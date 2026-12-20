-- Explicit opt-in in a disposable CV staging clone. Set cv021.entity to the approved LegalEntity.id in the transaction.
BEGIN;
INSERT INTO "BusinessUnit" (id,"publicId",code,name,"legalEntityId","updatedAt") VALUES ('cv021-unit','BU-021','021','021',current_setting('cv021.entity'),now());
INSERT INTO "Brand"(id,"publicId",code,name,"displayName","legalEntityId","businessUnitId","updatedAt") VALUES ('cv021-brand','BR-021','021','021','021',current_setting('cv021.entity'),'cv021-unit',now());
INSERT INTO "Permission"(id,key,name,resource,action,"updatedAt") VALUES ('cv021-access','021.access','021 workspace','021','access',now());
INSERT INTO "Role"(id,key,name,"updatedAt") SELECT 'cv021-'||k,'021_'||k,'021 '||k,now() FROM unnest(array['owner','finance','purchasing','warehouse','service','marketing','fulfillment','partner']) AS roles(k);
INSERT INTO "RolePermission"(id,"roleId","permissionId") SELECT id||'-access',id,'cv021-access' FROM "Role" WHERE id IN ('cv021-owner','cv021-finance','cv021-service','cv021-warehouse','cv021-purchasing','cv021-marketing','cv021-fulfillment','cv021-partner') AND left(key,4)='021_';
COMMIT;
