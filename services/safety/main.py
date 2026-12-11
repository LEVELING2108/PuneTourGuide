from fastapi import FastAPI, HTTPException, Query, WebSocket, WebSocketDisconnect, Request
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
import httpx
import logging
import uuid
import hmac
import hashlib
import secrets
import time
import json
import os
import asyncio
import redis.asyncio as redis
from typing import Dict, List
from dotenv import load_dotenv
from contextlib import asynccontextmanager

load_dotenv()

# Logs: one line per event with a timestamp. Never log tokens, coordinates in bulk, or
# connection strings with passwords (security rules).
logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO").upper(),
    format="%(asctime)s %(levelname)s safety %(message)s",
)
logger = logging.getLogger("safety")


def _scrub_event(event, _hint):
    """Error reports keep the error and route only: no bodies, headers, query strings or IPs."""
    req = event.get("request")
    if req:
        event["request"] = {"method": req.get("method"), "url": (req.get("url") or "").split("?")[0]}
    event.pop("user", None)
    event.pop("extra", None)
    return event


# Error reporting (TECH_DESIGN §12): off unless SENTRY_DSN is set
if os.getenv("SENTRY_DSN"):
    import sentry_sdk

    sentry_sdk.init(
        dsn=os.getenv("SENTRY_DSN"),
        environment=os.getenv("SENTRY_ENVIRONMENT", "production"),
        release=os.getenv("SENTRY_RELEASE") or os.getenv("RENDER_GIT_COMMIT"),
        send_default_pii=False,
        traces_sample_rate=0,
        before_send=_scrub_event,
    )


def _safe_url(url: str) -> str:
    """redis://user:secret@host:6379 -> redis://host:6379 for logs."""
    scheme, _, rest = url.partition("://")
    return f"{scheme}://{rest.rsplit('@', 1)[-1]}"

# Redis Configuration
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
redis_client = redis.from_url(REDIS_URL, decode_responses=True)
REDIS_OK = False  # set at startup; when Redis is down we fall back to in-process memory

# In-memory fallbacks (single process only) so SOS keeps working without Redis
_mem_kv: Dict[str, str] = {}
_mem_subs: Dict[str, List[asyncio.Queue]] = {}

async def kv_get(key: str):
    if REDIS_OK:
        try:
            return await redis_client.get(key)
        except Exception as e:
            logger.error(f"Redis get failed: {e}")
    return _mem_kv.get(key)

async def kv_set(key: str, value: str, ex: int):
    if REDIS_OK:
        try:
            await redis_client.set(key, value, ex=ex)
            return
        except Exception as e:
            logger.error(f"Redis set failed: {e}")
    _mem_kv[key] = value

async def publish(channel: str, data: str):
    if REDIS_OK:
        try:
            await redis_client.publish(channel, data)
            return
        except Exception as e:
            logger.error(f"Redis publish failed: {e}")
    for q in _mem_subs.get(channel, []):
        q.put_nowait(data)

# Rate Limiter Configuration
limiter = Limiter(key_func=get_remote_address, storage_uri=REDIS_URL, in_memory_fallback_enabled=True)

# Global HTTP client with robust headers
http_client = httpx.AsyncClient(
    timeout=20.0,
    headers={
        "User-Agent": "ROADSoS/1.0 (https://github.com/LEVELING2108/RoadSoS)",
        "Accept": "application/json"
    }
)

# Mirror Health Tracking
# Worldwide mirrors only (overpass.osm.ch holds Swiss data and returned nothing for India).
# Production: set OVERPASS_ENDPOINTS (comma-separated), ideally a self-hosted instance.
OVERPASS_ENDPOINTS = [
    u.strip() for u in os.getenv("OVERPASS_ENDPOINTS", "").split(",") if u.strip()
] or [
    "https://overpass-api.de/api/interpreter",
    "https://lz4.overpass-api.de/api/interpreter",
    "https://overpass.private.coffee/api/interpreter",
    "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
]
MIRROR_STATUS = {url: {"fails": 0, "last_error": None} for url in OVERPASS_ENDPOINTS}

# Public mirrors often take 10-20 s for a query in India. Give each mirror up to 20 s, but answer
# within 25 s overall: past that the app shows the 112 button and the help points saved offline.
MIRROR_TIMEOUT_S = 20.0
LIVE_DEADLINE_S = 25.0

def get_healthy_endpoint(preferred_idx: int) -> str:
    n = len(OVERPASS_ENDPOINTS)
    for i in range(n):
        ep = OVERPASS_ENDPOINTS[(preferred_idx + i) % n]
        if MIRROR_STATUS[ep]["fails"] < 3:
            return ep
    least_failed = min(OVERPASS_ENDPOINTS, key=lambda ep: MIRROR_STATUS[ep]["fails"])
    logger.info(f"All mirrors unhealthy. Resetting status and selecting: {least_failed}")
    for ep in OVERPASS_ENDPOINTS:
        MIRROR_STATUS[ep]["fails"] = 0
    return least_failed

@asynccontextmanager
async def lifespan(app: FastAPI):
    logger.info("Initializing ROADSoS Backend...")
    logger.info(f"Connecting to Redis at {_safe_url(REDIS_URL)}")
    global REDIS_OK
    try:
        await redis_client.ping()
        REDIS_OK = True
        logger.info("Redis connected")
    except Exception as e:
        logger.error(f"Redis unavailable ({type(e).__name__}). Using in-memory fallback: live tracking is NOT shared across instances.")
    
    yield
    await http_client.aclose()
    await redis_client.aclose()

app = FastAPI(title="Pune Explorer Safety Service", lifespan=lifespan)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

app.add_middleware(
    CORSMiddleware,
    # Public, credential-free API. Production sets ALLOWED_ORIGINS to the app's own origins.
    allow_origins=[o.strip() for o in os.getenv("ALLOWED_ORIGINS", "*").split(",") if o.strip()],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

SESSION_TTL = 24 * 3600          # a trip or an SOS rarely runs longer; the app renews by re-creating
MAX_MESSAGE_BYTES = 512


def _token_hash(token: str) -> str:
    return hashlib.sha256(token.encode()).hexdigest()


def _valid_session_id(session_id: str) -> bool:
    try:
        return str(uuid.UUID(session_id, version=4)) == session_id
    except ValueError:
        return False


@app.post("/api/create-session")
# Generous per IP: carrier CGNAT puts many phones behind one address, and SOS must not be refused.
@limiter.limit("30/minute")
async def create_session(request: Request):
    """New tracking session. Only the holder of `publish_token` can send locations;
    anyone with the session id (the tracking link) can watch."""
    session_id = str(uuid.uuid4())
    token = secrets.token_urlsafe(32)
    meta = json.dumps({"tokenHash": _token_hash(token), "createdAt": int(time.time()), "ended": False})
    await kv_set(f"sess:{session_id}", meta, ex=SESSION_TTL)
    return {"session_id": session_id, "publish_token": token, "expires_in": SESSION_TTL}


async def _session(session_id: str):
    if not _valid_session_id(session_id):
        return None
    raw = await kv_get(f"sess:{session_id}")
    return json.loads(raw) if raw else None


def _authorised(meta, token) -> bool:
    return bool(token) and hmac.compare_digest(meta["tokenHash"], _token_hash(token))


@app.post("/api/close-session")
@limiter.limit("30/minute")
async def close_session(request: Request):
    """End sharing: watchers are told, and the last location is dropped."""
    body = await request.json()
    session_id, token = str(body.get("session_id", "")), str(body.get("publish_token", ""))
    meta = await _session(session_id)
    if not meta or not _authorised(meta, token):
        raise HTTPException(status_code=404, detail="Session not found")
    meta["ended"] = True
    await kv_set(f"sess:{session_id}", json.dumps(meta), ex=3600)
    await kv_set(f"loc:{session_id}", "", ex=1)
    await publish(f"track:{session_id}", json.dumps({"type": "ended", "ts": int(time.time() * 1000)}))
    return {"ok": True}


def _clean_location(raw: str):
    """Accept only {lat, lng, acc?, ts?} with sane values; return the JSON to relay, or None."""
    if len(raw.encode()) > MAX_MESSAGE_BYTES:
        return None
    try:
        d = json.loads(raw)
        lat, lng = float(d["lat"]), float(d["lng"])
    except (ValueError, KeyError, TypeError):
        return None
    if not (-90 <= lat <= 90 and -180 <= lng <= 180):
        return None
    out = {"type": "loc", "lat": round(lat, 6), "lng": round(lng, 6), "ts": int(time.time() * 1000)}
    acc = d.get("acc")
    if isinstance(acc, (int, float)) and 0 <= acc < 100000:
        out["acc"] = round(float(acc), 1)
    return json.dumps(out)


async def redis_listener(websocket: WebSocket, session_id: str):
    if not REDIS_OK:
        q: asyncio.Queue = asyncio.Queue()
        _mem_subs.setdefault(f"track:{session_id}", []).append(q)
        try:
            while True:
                await websocket.send_text(await q.get())
        finally:
            _mem_subs[f"track:{session_id}"].remove(q)
        return
    pubsub = redis_client.pubsub()
    await pubsub.subscribe(f"track:{session_id}")
    try:
        async for message in pubsub.listen():
            if message["type"] == "message":
                await websocket.send_text(message["data"])
    except Exception as e:
        logger.error(f"Redis Listener Error: {e}")
    finally:
        try:
            await pubsub.unsubscribe(f"track:{session_id}")
        except Exception:
            pass
        try:
            await pubsub.aclose()
        except Exception:
            pass

@app.websocket("/ws/track/{session_id}")
async def websocket_endpoint(websocket: WebSocket, session_id: str):
    """Watch a session. The sharing phone first sends {"type":"auth","token":...} to publish.
    (The token never goes in the URL, so it cannot end up in access logs.)"""
    meta = await _session(session_id)
    # Accept before closing so the browser receives the 4404 code ("link not valid");
    # a refused handshake only shows up as a generic network error.
    await websocket.accept()
    if not meta:
        await websocket.close(code=4404)
        return
    can_publish = False
    if meta.get("ended"):
        await websocket.send_text(json.dumps({"type": "ended"}))
    else:
        last_loc = await kv_get(f"loc:{session_id}")
        if last_loc:
            await websocket.send_text(last_loc)

    listener_task = asyncio.create_task(redis_listener(websocket, session_id))
    try:
        while True:
            data = await websocket.receive_text()
            if not can_publish:
                # Watchers are read-only until a valid auth message arrives.
                try:
                    msg = json.loads(data) if len(data) <= MAX_MESSAGE_BYTES else {}
                except ValueError:
                    msg = {}
                if isinstance(msg, dict) and msg.get("type") == "auth" and _authorised(meta, str(msg.get("token", ""))):
                    can_publish = True
                continue
            clean = _clean_location(data)
            if clean is None:
                continue
            await kv_set(f"loc:{session_id}", clean, ex=SESSION_TTL)
            await publish(f"track:{session_id}", clean)
    except WebSocketDisconnect:
        logger.info("Tracking socket closed")
    except Exception as e:
        logger.error(f"WebSocket Error: {type(e).__name__}")
    finally:
        listener_task.cancel()
        try:
            await listener_task
        except asyncio.CancelledError:
            pass

async def fetch_with_failover(query: str, endpoint_idx: int, deadline: float, attempts: int = 3):
    """Run one Overpass query, moving to the next mirror on failure, until `deadline`
    (event-loop time). Returns (elements, ok)."""
    loop = asyncio.get_running_loop()
    for attempt in range(min(attempts, len(OVERPASS_ENDPOINTS))):
        left = deadline - loop.time()
        if left < 2:
            break
        elements = await fetch_parallel(query, endpoint_idx + attempt, min(MIRROR_TIMEOUT_S, left))
        if elements is not None:
            return elements, True
    return [], False


async def fetch_parallel(query: str, endpoint_idx: int, timeout: float = MIRROR_TIMEOUT_S):
    """One attempt against one mirror: the element list, or None if the mirror failed."""
    endpoint = get_healthy_endpoint(endpoint_idx)

    try:
        logger.info(f"Querying {endpoint}...")
        response = await http_client.post(endpoint, data={"data": query}, timeout=timeout)
        
        if response.status_code == 200:
            MIRROR_STATUS[endpoint]["fails"] = 0
            elements = response.json().get("elements", [])
            logger.info(f"Success from {endpoint}: {len(elements)} items")
            return elements
        
        error_msg = f"HTTP {response.status_code}"
        MIRROR_STATUS[endpoint]["fails"] += 1
        MIRROR_STATUS[endpoint]["last_error"] = error_msg
        logger.error(f"Fail from {endpoint}: {error_msg}")
        return None
        
    except httpx.TimeoutException:
        MIRROR_STATUS[endpoint]["fails"] += 1
        MIRROR_STATUS[endpoint]["last_error"] = "Timeout"
        logger.error(f"Error from {endpoint}: Request Timeout ({timeout:.0f}s)")
        return None
    except httpx.ConnectError:
        MIRROR_STATUS[endpoint]["fails"] += 1
        MIRROR_STATUS[endpoint]["last_error"] = "ConnectError"
        logger.error(f"Error from {endpoint}: Connection Failed")
        return None
    except Exception as e:
        err_name = type(e).__name__
        MIRROR_STATUS[endpoint]["fails"] += 1
        MIRROR_STATUS[endpoint]["last_error"] = err_name
        logger.error(f"Error from {endpoint}: {err_name} - {str(e)}")
        return None

import math

def haversine_dist(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    R = 6371.0
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = math.sin(dlat / 2)**2 + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(dlon / 2)**2
    a = min(1.0, max(0.0, a))
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return round(R * c, 1)

from dsa_engine import SpatialKDTree, TopKHeap, GeohashUtil

@app.get("/api/emergency-services")
# Generous per IP: carrier CGNAT puts many users behind one address, and results are geohash-cached.
@limiter.limit("60/minute")
async def get_emergency_services(
    request: Request,
    lat: float = Query(..., description="Latitude"),
    lon: float | None = Query(None, description="Longitude"),
    lng: float | None = Query(None, description="Longitude (alias)"),
    radius: int = Query(5000, ge=100, le=20000, description="Radius")
):
    lon = lon if lon is not None else lng
    if lon is None:
        raise HTTPException(status_code=422, detail="lon or lng is required")
    geohash_code = GeohashUtil.encode(lat, lon, precision=6)
    geo_key = f"svc:{geohash_code}_{radius}"
    cached_data = await kv_get(geo_key)
    if cached_data:
        return {"services": json.loads(cached_data)}

    # Overpass stops a query itself just before we would give up on it
    ql_timeout = int(MIRROR_TIMEOUT_S) - 2
    deadline = asyncio.get_running_loop().time() + LIVE_DEADLINE_S

    # UNIVERSALLY SUPPORTED UNION OVERPASS QUERIES
    queries = [
        f'[out:json][timeout:{ql_timeout}];(node(around:{radius},{lat},{lon})["amenity"~"hospital|clinic|doctors|pharmacy"];way(around:{radius},{lat},{lon})["amenity"~"hospital|clinic|doctors|pharmacy"];);out center;',
        f'[out:json][timeout:{ql_timeout}];(node(around:{radius},{lat},{lon})["amenity"~"police|fire_station"];way(around:{radius},{lat},{lon})["amenity"~"police|fire_station"];node(around:{radius},{lat},{lon})["emergency"~"police|fire_station"];);out center;',
        f'[out:json][timeout:{ql_timeout}];(node(around:{radius},{lat},{lon})["shop"~"car_repair|tyres|car|motorcycle"];way(around:{radius},{lat},{lon})["shop"~"car_repair|tyres|car|motorcycle"];node(around:{radius},{lat},{lon})["emergency"~"towing|technical_rescue"];);out center;'
    ]

    tasks = [fetch_with_failover(q, i, deadline) for i, q in enumerate(queries)]
    results_list = await asyncio.gather(*tasks)
    all_elements = [item for elements, _ in results_list for item in elements]
    complete = all(ok for _, ok in results_list)
    
    if not all_elements:
        logger.warning("No parallel results. Trying single robust union query.")
        agg = f'[out:json][timeout:{ql_timeout}];(node(around:{radius},{lat},{lon})["amenity"~"hospital|police|fire_station"];way(around:{radius},{lat},{lon})["amenity"~"hospital|police|fire_station"];);out center;'
        all_elements, _ = await fetch_with_failover(agg, 0, deadline)
        complete = False

    final_results = []
    seen_ids = set()
    for el in all_elements:
        el_id = el.get("id")
        if not el_id or el_id in seen_ids:
            continue
        seen_ids.add(el_id)
        tags = el.get("tags", {})
        category = tags.get("amenity") or tags.get("shop") or tags.get("emergency") or tags.get("healthcare")
        if not category: continue
        
        is_trauma = "trauma" in tags.get("healthcare:speciality", "").lower() or tags.get("emergency") == "yes" or "hospital" in (tags.get("healthcare") or "").lower()
        is_showroom = tags.get("shop") in ["car", "motorcycle"]
        
        e_lat = el.get("lat") if el.get("lat") is not None else el.get("center", {}).get("lat")
        e_lon = el.get("lon") if el.get("lon") is not None else el.get("center", {}).get("lon")
        dist = haversine_dist(lat, lon, e_lat, e_lon) if e_lat is not None and e_lon is not None else None

        final_results.append({
            "id": el_id,
            "name": tags.get("name") or f"Nearby {category.replace('_', ' ').title()}",
            "category": category,
            "type": "trauma_center" if is_trauma else ("showroom" if is_showroom else category),
            "phone": tags.get("phone") or tags.get("contact:phone") or tags.get("emergency:phone"),
            "lat": e_lat,
            "lon": e_lon,
            "address": tags.get("addr:full") or f"{tags.get('addr:street', '')} {tags.get('addr:housenumber', '')}".strip(),
            "is_recommended": is_trauma,
            "distance": dist
        })
    
    # No invented facilities: in an emergency a fake hospital is worse than an honest empty list.
    # The app shows "call 112" when this is empty. Empty results are not cached so the next call retries.
    if not final_results:
        logger.warning("No Overpass elements found for this area.")
        return {"services": [], "status": "unavailable"}
    
    # DSA Category-Balanced Selection: Guarantees Top Candidates for Medical, Security (Police), and Rescue (Repairs)
    top_services = TopKHeap.select_top_k(final_results, k_per_category=10)
    if top_services:
        top_services[0]["is_nearest"] = True

    if complete:
        await kv_set(geo_key, json.dumps(top_services), ex=6 * 3600)
    return {"services": top_services, "status": "ok" if complete else "partial"}

# HEAD too: uptime monitors (UptimeRobot) check with HEAD and would report a 405 as down.
@app.api_route("/health", methods=["GET", "HEAD"])
def health_check():
    return {"status": "healthy"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)

