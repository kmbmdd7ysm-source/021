-- Apply AFTER attach.sql on a designated staging database owned by CV.
CREATE OR REPLACE VIEW cv021.active_grants WITH (security_barrier=true) AS
 SELECT g.id AS grant_id,u."publicId" AS staff,s.id AS session_id,substring(r.key from 5) AS role
 FROM public."UserRole" g
 JOIN public."Role" r ON r.id=g."roleId"
 JOIN public."RolePermission" rp ON rp."roleId"=r.id
 JOIN public."Permission" p ON p.id=rp."permissionId" AND p.key='021.access'
 JOIN public."Brand" b ON b.id=g."brandId"
 JOIN public."BusinessUnit" bu ON bu.id=b."businessUnitId"
 JOIN public."User" u ON u.id=g."userId"
 JOIN public."Session" s ON s."userId"=u.id
 WHERE b."publicId"='BR-021' AND b.code='021' AND bu.code='021' AND bu.status='ACTIVE'
 AND b.status='ACTIVE' AND u.status='ACTIVE' AND u."mfaEnabled" AND g."locationId" IS NULL
 AND (g."businessUnitId" IS NULL OR g."businessUnitId"=bu.id)
 AND (g."legalEntityId" IS NULL OR g."legalEntityId"=b."legalEntityId")
 AND r.key LIKE '021\_%' AND (g."expiresAt" IS NULL OR g."expiresAt">now())
 AND NOT EXISTS(SELECT 1 FROM public."UserPermissionOverride" deny WHERE deny."userId"=u.id
 AND deny."permissionId"=p.id AND deny.effect='DENY' AND (deny."expiresAt" IS NULL OR deny."expiresAt">now())
 AND (deny."brandId" IS NULL OR deny."brandId"=b.id)
 AND (deny."businessUnitId" IS NULL OR deny."businessUnitId"=bu.id)
 AND (deny."legalEntityId" IS NULL OR deny."legalEntityId"=b."legalEntityId"))
 AND s."revokedAt" IS NULL AND s."expiresAt">now();
REVOKE ALL ON cv021.active_grants FROM PUBLIC;
