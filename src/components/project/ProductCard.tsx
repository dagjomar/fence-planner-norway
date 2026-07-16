import type { ProductInfo } from "@/types";

export function ProductCard({ product }: { product: ProductInfo }) {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-sm font-semibold text-slate-900">Valgt produkt</h3>
      <div className="mt-2">
        <div className="text-base font-medium text-slate-900">{product.name}</div>
        <div className="text-xs text-slate-500">{product.supplier}</div>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
        <dt className="text-slate-500">Materiale</dt><dd>{product.material}</dd>
        <dt className="text-slate-500">Farge</dt><dd>{product.color}</dd>
        <dt className="text-slate-500">Høyde</dt><dd>{product.nominalHeightCm} cm</dd>
        <dt className="text-slate-500">Panelbredde</dt><dd>{product.panelWidthCm} cm</dd>
        <dt className="text-slate-500">Stolpeavstand</dt><dd>{product.postSpacingCm} cm</dd>
        <dt className="text-slate-500">Montering</dt><dd>{product.mountingMethod}</dd>
        <dt className="text-slate-500">Stolpelys</dt><dd>{product.postLightsAvailable ? "Tilgjengelig" : "Nei"}</dd>
      </dl>
      <p className="mt-3 text-xs text-slate-600">{product.priceNotes}</p>
      {product.productUrl && (
        <a
          href={product.productUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-3 inline-flex items-center justify-center rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
        >
          Åpne produktside →
        </a>
      )}
      {product.generalComments && (
        <p className="mt-2 text-xs italic text-slate-500">{product.generalComments}</p>
      )}
    </section>
  );
}
