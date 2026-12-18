import { prisma } from '../lib/prisma';
import { helpRepo } from '../v1/help/help.repository';
import { nearestHospital, PLACES, ROUTES } from './catalogue';

async function seedPlaces() {
  const ids = new Map<string, number>();
  for (const p of PLACES) {
    const hospital = nearestHospital(p);
    const data = {
      name: p.name,
      name_mr: p.name_mr,
      category: p.category,
      kind: p.kind ?? null,
      area: p.area,
      address: p.area + ', Pune',
      latitude: p.lat,
      longitude: p.lng,
      description: p.description,
      description_mr: p.description_mr ?? null,
      hours: p.hours,
      opensAt: p.opensAt ?? null,
      closesAt: p.closesAt ?? null,
      entryFee: p.entryFee,
      free: p.free,
      visitMinutes: p.visitMinutes,
      visitTime: p.visitMinutes >= 60 ? `${Math.round((p.visitMinutes / 60) * 10) / 10} hr` : `${p.visitMinutes} min`,
      accessible: p.accessible ?? false,
      weakSignal: p.weakSignal ?? false,
      xp: p.xp,
      estYear: p.estYear ?? '',
      popularity: p.popularity,
      nearestHospitalName: hospital.name,
      nearestHospitalKm: hospital.km,
      curated: true,
    };
    // Matched by the catalogue name it was seeded from, so a rename in the admin console still matches
    const existing = await prisma.place.findFirst({
      where: { OR: [{ catalogueName: p.name }, { catalogueName: null, name: p.name }] },
      orderBy: { id: 'asc' },
      select: { id: true, adminEditedAt: true },
    });
    // An admin's edits win: a place changed in the admin console is never overwritten here
    const id = !existing
      ? (await prisma.place.create({ data: { ...data, catalogueName: p.name } })).id
      : existing.adminEditedAt
        ? existing.id
        : (await prisma.place.update({ where: { id: existing.id }, data: { ...data, catalogueName: p.name } })).id;
    ids.set(p.name, id);
  }
  return ids;
}

async function seedRoutes(placeIds: Map<string, number>) {
  for (const r of ROUTES) {
    const { stops, ...fields } = r;
    const route = await prisma.route.upsert({ where: { slug: r.slug }, update: fields, create: fields });
    await prisma.routeStop.deleteMany({ where: { routeId: route.id } });
    await prisma.routeStop.createMany({
      data: stops.map((s, i) => {
        const placeId = placeIds.get(s.place);
        if (!placeId) throw new Error(`Route ${r.slug}: unknown place ${s.place}`);
        return { routeId: route.id, placeId, order: i, time: s.time };
      }),
    });
  }
}

/**
 * Idempotent: upserts curated places by catalogue name and routes by slug. Places an admin has edited
 * (adminEditedAt) are left as they are, and the seed never changes a place's status (draft, hidden).
 */
export async function seedCatalogue() {
  const ids = await seedPlaces();
  await seedRoutes(ids);
  // Real nearest hospitals from the OSM import win over the bootstrap list (no-op before the first import).
  await helpRepo.refreshPlaceHospitals();
  return { places: ids.size, routes: ROUTES.length };
}
