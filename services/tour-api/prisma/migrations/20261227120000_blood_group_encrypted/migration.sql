-- Blood group is encrypted like the other medical fields. The API converts the saved plain values when it starts
-- (the key is not in the database) and leaves "bloodGroup" empty from then on.
ALTER TABLE "MedicalProfile" ADD COLUMN "bloodGroupEnc" TEXT;
