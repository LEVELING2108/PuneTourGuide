-- AlterTable
ALTER TABLE "DayRun" ADD COLUMN "visits" JSONB NOT NULL DEFAULT '[]';

-- Trip history: fill in the places of trips that already ended, from the stops still in the plan
-- (timestamps are stored as UTC; a stop counts when it was ticked while the trip ran; deleted stops can't be recovered).
UPDATE "DayRun" r
SET "visits" = v.visits
FROM (
  SELECT r2."id",
         jsonb_agg(
           jsonb_build_object(
             'placeId', s."placeId",
             'name', COALESCE(p."name", s."name"),
             'nameMr', COALESCE(p."name_mr", s."name_mr"),
             'category', p."category",
             'area', p."area",
             'at', to_char(s."doneAt", 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
             'xp', s."xpAwarded"
           )
           ORDER BY s."doneAt"
         ) AS visits
  FROM "DayRun" r2
  JOIN "ItineraryDay" d ON d."userId" = r2."userId"
  JOIN "ItineraryStop" s ON s."itineraryDayId" = d."id"
  LEFT JOIN "Place" p ON p."id" = s."placeId"
  WHERE r2."endedAt" IS NOT NULL
    AND s."done" = true
    AND s."doneAt" BETWEEN r2."startedAt" AND r2."endedAt"
  GROUP BY r2."id"
) v
WHERE r."id" = v."id";
