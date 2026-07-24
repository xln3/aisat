"""Refresh the actual active-satellite catalog and leave an audit record.

This is intentionally separate from AI/special classification.  CelesTrak
updates identity and orbital data; the evidence-backed space-AI report updates
AI-computing profiles.  Neither source silently upgrades the other.
"""
import asyncio
import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path

sys.path.insert(0, "/app")

from sqlalchemy import text

from app.database import AsyncSessionLocal
from app.services.tle_fetcher import TLEFetcher


async def main(snapshot: Path | None = None) -> int:
    fetcher = TLEFetcher()
    started_at = datetime.now(timezone.utc)
    source_url = (
        f"file://{snapshot}"
        if snapshot
        else f"{fetcher.base_url}?GROUP=active&FORMAT=tle|json"
    )

    async with AsyncSessionLocal() as db:
        refresh_id = (
            await db.execute(
                text(
                    """
                    INSERT INTO satellite_catalog_refreshes
                        (source_id, started_at, status, source_url, importer_version)
                    VALUES
                        ('celestrak', :started_at, 'running', :source_url, '2026-07-23.1')
                    RETURNING id
                    """
                ),
                {"started_at": started_at, "source_url": source_url},
            )
        ).scalar_one()
        await db.commit()

        try:
            if snapshot:
                with snapshot.open(encoding="utf-8") as handle:
                    satellites = fetcher._parse_gp_json(json.load(handle))
            else:
                satellites = await fetcher.fetch_all_active()
            epochs = [
                datetime.fromisoformat(row["epoch"].replace("Z", "+00:00"))
                for row in satellites
                if row.get("epoch")
            ]
            stats = await fetcher.update_database(db, satellites)
            await db.execute(
                text(
                    """
                    UPDATE satellite_catalog_refreshes
                    SET completed_at=:completed_at,
                        source_epoch_min=:epoch_min,
                        source_epoch_max=:epoch_max,
                        records_received=:received,
                        records_added=:added,
                        records_updated=:updated,
                        records_skipped=:skipped,
                        status='completed'
                    WHERE id=:refresh_id
                    """
                ),
                {
                    "completed_at": datetime.now(timezone.utc),
                    "epoch_min": min(epochs) if epochs else None,
                    "epoch_max": max(epochs) if epochs else None,
                    "received": len(satellites),
                    "added": stats["added"],
                    "updated": stats["updated"],
                    "skipped": stats["skipped"],
                    "refresh_id": refresh_id,
                },
            )
            await db.commit()
            print({"received": len(satellites), **stats})
            return 0
        except Exception as exc:
            await db.rollback()
            await db.execute(
                text(
                    """
                    UPDATE satellite_catalog_refreshes
                    SET completed_at=:completed_at, status='failed',
                        error_message=:error_message
                    WHERE id=:refresh_id
                    """
                ),
                {
                    "completed_at": datetime.now(timezone.utc),
                    "error_message": str(exc)[:2000],
                    "refresh_id": refresh_id,
                },
            )
            await db.commit()
            raise


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--snapshot",
        type=Path,
        help="Import a previously downloaded CelesTrak GP JSON snapshot.",
    )
    args = parser.parse_args()
    if args.snapshot and not args.snapshot.is_file():
        parser.error(f"snapshot does not exist: {args.snapshot}")
    raise SystemExit(asyncio.run(main(args.snapshot)))
