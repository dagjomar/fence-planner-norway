/** @vitest-environment happy-dom */
import { describe, expect, it } from "vitest";
import { parseTeigXml } from "@/lib/matrikkel";

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<wfs:FeatureCollection xmlns:matrikkel="http://www.statkart.no/matrikkel"
  xmlns:wfs="http://www.opengis.net/wfs" xmlns:gml="http://www.opengis.net/gml" numberOfFeatures="1">
  <gml:featureMembers>
    <matrikkel:TEIGWFS gml:id="TEIGWFS.278372797">
      <matrikkel:TEIGID>278372797</matrikkel:TEIGID>
      <matrikkel:KOMMUNENR>5001</matrikkel:KOMMUNENR>
      <matrikkel:AREAL>1464.0</matrikkel:AREAL>
      <matrikkel:GARDSNR>101</matrikkel:GARDSNR>
      <matrikkel:BRUKSNR>58</matrikkel:BRUKSNR>
      <matrikkel:FLATE>
        <gml:Polygon>
          <gml:exterior>
            <gml:LinearRing>
              <gml:posList>63.38601361 10.3688083 63.38589129 10.36953585 63.38619424 10.36979802 63.38628101 10.36928608 63.38632715 10.36901373 63.38601361 10.3688083</gml:posList>
            </gml:LinearRing>
          </gml:exterior>
        </gml:Polygon>
      </matrikkel:FLATE>
      <matrikkel:MATRIKKELNR>101 / 58</matrikkel:MATRIKKELNR>
    </matrikkel:TEIGWFS>
  </gml:featureMembers>
</wfs:FeatureCollection>`;

describe("parseTeigXml", () => {
  it("parses GML lat/lon posList into GeoJSON lon/lat polygons", () => {
    const features = parseTeigXml(SAMPLE, {
      code: "GL16",
      address: "Gammel-lina 16",
      teigPath: "5001-101-58-0-0",
    });
    expect(features).toHaveLength(1);
    const f = features[0];
    expect(f.properties.code).toBe("GL16");
    expect(f.properties.matrikkelNr).toBe("101 / 58");
    expect(f.properties.arealM2).toBe(1464);
    expect(f.properties.teigId).toBe("278372797");
    const ring = f.geometry.coordinates[0];
    expect(ring[0]).toEqual([10.3688083, 63.38601361]);
    expect(ring[1]).toEqual([10.36953585, 63.38589129]);
    // closed ring
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });
});
