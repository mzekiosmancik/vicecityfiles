import { SectionHeading } from "@/components/shared/section-heading";
import { MapExplorer } from "@/features/map/map-explorer";
import { ViceMap } from "@/features/map/vice-map";
import { buildMetadata } from "@/lib/seo";
import { buildMapRegions } from "@/lib/map";
import { SAMPLE_MAP } from "@/data/map-sample";
import { getAllWikiEntries, getMapImage } from "@/services/wordpress";

export const revalidate = 300;

export const metadata = buildMetadata({
  title: "Interactive Leonida Map",
  description:
    "Explore Leonida — Vice City, Leonida Keys, Grassrivers and more — on an interactive map with filterable locations, collectibles and progress tracking. Fan-made, not official.",
  path: "/map",
});

export default async function MapPage() {
  const [entries, mapImage] = await Promise.all([getAllWikiEntries(), getMapImage()]);
  const regions = buildMapRegions(entries);
  // Phase 1: design runs on sample data. Phase 2 swaps in getMapData() from WordPress.
  const data = SAMPLE_MAP;

  return (
    <>
      <section
        className="relative mt-16 h-[calc(100svh-4rem)] min-h-[520px] overflow-hidden border-b border-white/10 bg-[#040b13]"
        aria-label="Interactive map"
      >
        <MapExplorer data={data} />
      </section>

      <div id="regions" className="container scroll-mt-20 py-16">
        <SectionHeading
          eyebrow="Cartography Division // Region Index"
          title="The City Grid"
          description="Every region of Leonida from the archive. Pick a region to see the location files inside it."
        />
        <ViceMap regions={regions} mapImage={mapImage} />
        <p className="mt-8 rounded-lg border border-neon-yellow/20 bg-neon-yellow/5 p-4 font-mono text-xs leading-relaxed text-muted-foreground">
          ⚠ This is fan-made cartography based on public footage and official region names. It is not official material
          and will be updated as new evidence is confirmed.
        </p>
      </div>
    </>
  );
}
