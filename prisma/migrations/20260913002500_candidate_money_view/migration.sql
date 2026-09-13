CREATE VIEW candidate_money AS
SELECT s."candFecId", COALESCE(g.slug, cr."rootKey", 'cmte:' || s."committeeId") AS "groupKey",
  COALESCE(g.name, rootc.name, CASE cr."rootKey" WHEN 'agg' THEN 'Individual donors' WHEN 'other' THEN 'Other / unitemized' ELSE NULL END, regexp_replace(cr."rootKey", '^(org:|ind:)', ''), c.name) AS "groupName",
  COALESCE(g.category, 'Other') AS category,
  SUM(CASE WHEN s.kind NOT IN ('IE_OPPOSE', 'COMM_OPPOSE') THEN s.amount * COALESCE(cr.share, 1) ELSE 0 END) AS "forAmount",
  SUM(CASE WHEN s.kind IN ('IE_OPPOSE', 'COMM_OPPOSE') THEN s.amount * COALESCE(cr.share, 1) ELSE 0 END) AS "againstAmount",
  SUM(CASE WHEN s.kind = 'EARMARKED' THEN s.amount * COALESCE(cr.share, 1) ELSE 0 END) AS "earmarkedAmount",
  SUM(CASE WHEN s.kind IN ('IE_SUPPORT', 'COMM_SUPPORT') THEN s.amount * COALESCE(cr.share, 1) ELSE 0 END) AS "outsideFor",
  SUM(CASE WHEN s.kind IN ('IE_OPPOSE', 'COMM_OPPOSE') THEN s.amount * COALESCE(cr.share, 1) ELSE 0 END) AS "outsideAgainst",
  SUM(CASE WHEN f."passThrough" THEN s.amount * COALESCE(cr.share, 1) ELSE 0 END) AS "passThroughAmount",
  BOOL_OR(s.origin = 'EFILE') AS "hasPreliminary",
  BOOL_OR(COALESCE(f."passThrough",false)) AS "hasPassThrough",
  BOOL_OR(COALESCE(f."donorsPending",false)) AS "donorsPending",
  BOOL_OR(COALESCE(f."undisclosedSources",false)) AS "hasUndisclosed",
  BOOL_OR(c."crawlCompletedAt" IS NULL) AS "hasUnreviewed"
FROM "Support" s
JOIN "Committee" c ON c.id=s."committeeId"
LEFT JOIN "CommitteeRoot" cr ON cr."committeeId"=s."committeeId"
LEFT JOIN "GroupRoot" gr ON gr."rootKey"=COALESCE(cr."rootKey",'cmte:' || s."committeeId")
LEFT JOIN "Group" g ON g.slug=gr."groupSlug"
LEFT JOIN "Committee" rootc ON 'cmte:' || rootc.id=cr."rootKey"
LEFT JOIN "CommitteeFlags" f ON f."committeeId"=s."committeeId"
GROUP BY s."candFecId",COALESCE(g.slug, cr."rootKey", 'cmte:' || s."committeeId"),COALESCE(g.name, rootc.name, CASE cr."rootKey" WHEN 'agg' THEN 'Individual donors' WHEN 'other' THEN 'Other / unitemized' ELSE NULL END, regexp_replace(cr."rootKey", '^(org:|ind:)', ''), c.name),COALESCE(g.category,'Other');
