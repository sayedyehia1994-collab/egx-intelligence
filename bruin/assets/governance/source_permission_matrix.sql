/* @bruin

name: governance.source_permission_matrix
type: duckdb.sql
description: >
  One row per registered market-data source with its five use decisions, read
  straight from data/reference/source-permissions.json. Governance metadata
  only: no price, volume or index series passes through this asset.
owner: sayedyehia1994-collab
tags: ["governance"]

materialization:
  type: table
  strategy: create+replace

columns:
  - name: source_id
    type: varchar
    primary_key: true
    description: "Source id as registered in data/reference/source-permissions.json."
  - name: source_name
    type: varchar
    description: "Human-readable source name."
  - name: source_class
    type: varchar
    description: "official_primary, official_regulatory, independent_secondary, ..."
  - name: manual_review_only
    type: boolean
    description: "True when the registry allows reading this source by hand only."
  - name: collect
    type: varchar
  - name: store
    type: varchar
  - name: process
    type: varchar
  - name: display
    type: varchar
  - name: redistribute
    type: varchar
  - name: approved_uses
    type: integer
    description: "How many of the five uses are approved. The registry currently expects 0 for every source."
  - name: policy_version
    type: varchar

@bruin */

WITH registry AS (
    SELECT
        policyVersion AS policy_version,
        unnest(sources) AS source
    FROM read_json_auto('data/reference/source-permissions.json')
)

SELECT
    source.id AS source_id,
    source.name AS source_name,
    source.class AS source_class,
    coalesce(source.manualReviewOnly, false) AS manual_review_only,
    source.uses.collect AS collect,
    source.uses.store AS store,
    source.uses.process AS process,
    source.uses.display AS display,
    source.uses.redistribute AS redistribute,
    (
        CASE WHEN source.uses.collect = 'approved' THEN 1 ELSE 0 END
      + CASE WHEN source.uses.store = 'approved' THEN 1 ELSE 0 END
      + CASE WHEN source.uses.process = 'approved' THEN 1 ELSE 0 END
      + CASE WHEN source.uses.display = 'approved' THEN 1 ELSE 0 END
      + CASE WHEN source.uses.redistribute = 'approved' THEN 1 ELSE 0 END
    )::integer AS approved_uses,
    policy_version
FROM registry
ORDER BY source_id
