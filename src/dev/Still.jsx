import React from "react";
import { products } from "../data";
import Viewer from "../scene/Viewer";

/* Development only. /?still=3&view=turn frames one piece for a catalogue
   picture; the images in public/products were captured from here. */
export default function Still({ query }) {
  const product = products.find((p) => p.id === +query.get("still"));
  return <div style={{ position: "fixed", inset: 0 }}><Viewer product={product} still={query.get("view") || "front"} /></div>;
}
