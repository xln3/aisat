"""Supplement the catalog with per-CATNR CelesTrak fetches.

The GROUP=active snapshot is a curated subset; some in-orbit objects are only
available via per-CATNR queries.  This script imports saved per-CATNR GP JSON
files (fetched on the host) and tags their provenance so later audits can
distinguish them from the main catalog refresh.
"""
import asyncio
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, "/app")

from sqlalchemy import text

from app.database import AsyncSessionLocal
from app.services.tle_fetcher import TLEFetcher

IMPORTER_VERSION = "2026-07-25.catnr-supplement.1"


async def main(paths: list[str]) -> int:
    fetcher = TLEFetcher()
    rows = []
    for raw in paths:
        data = json.loads(Path(raw).read_text(encoding="utf-8"))
        rows.extend(fetcher._parse_gp_json(data))
    if not rows:
        print("nothing parsed")
        return 1
    async with AsyncSessionLocal() as db:
        refresh_id = (
            await db.execute(
                text(
                    """
                    INSERT INTO satellite_catalog_refreshes
                        (source_id, started_at, status, source_url,
                         importer_version, refresh_mode)
                    VALUES
                        ('celestrak', :started_at, 'running', :source_url,
                         :version, 'supplement')
                    RETURNING id
                    """
                ),
                {
                    "started_at": datetime.now(timezone.utc),
                    "source_url": ",".join(f"file://{p}" for p in paths),
                    "version": IMPORTER_VERSION,
                },
            )
        ).scalar_one()
        await db.commit()
        stats = await fetcher.update_database(db, rows)
        for row in rows:
            provenance = json.dumps({
                "source": "celestrak_catnr_supplement",
                "fetched_at": datetime.now(timezone.utc).isoformat(),
                "reason": "GROUP=active snapshot misses this object",
            })
            await db.execute(
                text(
                    """
                    UPDATE satellites SET extra_data =
                        extra_data || CAST(:provenance AS jsonb)
                    WHERE norad_id = :norad_id
                    """
                ),
                {"provenance": json.dumps(
                    {"catalog_supplement": json.loads(provenance)}),
                 "norad_id": row["norad_id"]},
            )
        await db.execute(
            text(
                """
                UPDATE satellite_catalog_refreshes
                SET completed_at=:completed_at, status='completed',
                    records_received=:received, records_added=:added,
                    records_updated=:updated, records_skipped=:skipped
                WHERE id=:refresh_id
                """
            ),
            {
                "completed_at": datetime.now(timezone.utc),
                "received": len(rows), "added": stats["added"],
                "updated": stats["updated"], "skipped": stats["skipped"],
                "refresh_id": refresh_id,
            },
        )
        await db.commit()
        print(f"refresh_id={refresh_id} stats={stats} rows={len(rows)}")
        return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main(sys.argv[1:])))
