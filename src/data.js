// The pieces modelled in 3D for the story sections. `piece` selects the model, `room` the colour behind it (see ROOMS).
export const products = [
  { id: 7, name: "Soleil Solitaire Ring", kind: "Rings", price: 165000, metal: "18K Yellow Gold", stone: "Diamond", piece: "solitaire", tone: "Yellow", room: "gold",
    about: "A round brilliant in four slim gold claws, a smaller one close at each side, and a single slim band lined with small diamonds." },
  { id: 8, name: "Trine Layered Ring", kind: "Rings", price: 185000, metal: "18K White and Rose Gold", stone: "Diamond", piece: "layers", tone: "White", room: "rose",
    about: "Three slim rows of diamonds, the middle one in rose gold, that part around the finger and meet beneath a single round brilliant." },
  { id: 2, name: "Étoile Drop Earrings", kind: "Earrings", price: 62900, metal: "18K White Gold", stone: "Diamond", piece: "earrings", tone: "White", room: "pearl",
    about: "Five pear-cut diamonds form a star at the ear, with one large pear hanging free beneath it." },
  { id: 3, name: "Lumière Pendant", kind: "Necklaces", price: 71900, metal: "18K Rose Gold", stone: "Diamond", piece: "pendant", tone: "Rose", room: "rose",
    about: "One pear-cut diamond in a halo of small brilliants, on a fine rose gold chain." },
  { id: 4, name: "Petale Tennis Bracelet", kind: "Bracelets", price: 98600, metal: "18K White Gold", stone: "Diamond", piece: "bracelet", tone: "White", room: "smoke",
    about: "Matched brilliants set edge to edge, all the way around the wrist." },
  { id: 5, name: "Astra Sculpted Cuff", kind: "Bracelets", price: 45800, metal: "Sterling Silver", stone: "No stone", piece: "cuff", tone: "Silver", room: "smoke",
    about: "An open cuff with one soft ridge that turns as it travels around the wrist." },
  { id: 6, name: "Muse Signet Ring", kind: "Rings", price: 38500, metal: "18K Yellow Gold", stone: "Onyx", piece: "signet", tone: "Yellow", room: "ember",
    about: "A broad oval of polished onyx set into a heavy yellow gold band." },
];
// Placeholder prices for the solitaire; the layered ring moves by the same steps. `r` is the girdle radius, drawn about 12% larger than life.
export const carats = {
  "1 ct": { r: 0.327, price: 118000 },
  "1.5 ct": { r: 0.375, price: 165000 },
  "2 ct": { r: 0.414, price: 239000 },
};
/* What the shop sells: `piece` is the photograph in public/products/photo.
   Prices are placeholders; metals and stones follow the names and pictures. */
export const collection = [
  { id: "c1", name: "Soleil Solitaire Diamond Ring", kind: "Rings", price: 165000, metal: "White Gold", stone: "Diamond", piece: "soleil-solitaire", room: "gold", still: true,
    about: "One round diamond in four claws, on a slim white gold band lined with small diamonds." },
  { id: "c2", name: "Étoile Rose Gold Diamond Drop Earrings", kind: "Earrings", price: 62900, metal: "Rose Gold", stone: "Diamond", piece: "etoile-rose", room: "gold", still: true,
    about: "A six-petal diamond star at the ear, with a pear-cut diamond in a bright halo hanging beneath it." },
  { id: "c3", name: "Rose Gold Pear Diamond Pendant", kind: "Necklaces", price: 71900, metal: "Rose Gold", stone: "Diamond", piece: "pear-pendant", room: "gold", still: true,
    about: "A pear-cut diamond in a halo, hung from a twist of small diamonds on a fine rose gold chain." },
  { id: "c4", name: "Sapphire Double-Halo Diamond Ring", kind: "Rings", price: 84500, metal: "White Gold", stone: "Sapphire and diamond", piece: "sapphire-halo", room: "gold", still: true,
    about: "A deep blue cushion-cut sapphire inside two rings of diamonds, on a diamond-lined band." },
  { id: "c5", name: "Rose Gold Floral Diamond Tennis Bracelet", kind: "Bracelets", price: 98600, metal: "Rose Gold", stone: "Diamond", piece: "floral-tennis", room: "gold", still: true,
    about: "Small diamond flowers linked by round brilliants, all the way around the wrist." },
  { id: "c6", name: "Rose Gold Diamond Layered Ring", kind: "Rings", price: 185000, metal: "Rose Gold", stone: "Diamond", piece: "layered-ring", room: "gold", still: true,
    about: "Open rose gold bands that sweep across the finger, two lined with diamonds and one holding three." },
  { id: "c7", name: "Astra Sculpted Gold Diamond Cuff", kind: "Bracelets", price: 45800, metal: "Yellow Gold", stone: "Diamond", piece: "astra-cuff", room: "gold", still: true,
    about: "An open gold cuff whose two strands cross at the front, one of them set with diamonds." },
  { id: "c8", name: "Rose Gold Triple-Layer Diamond Necklace", kind: "Necklaces", price: 38900, metal: "Rose Gold", stone: "Diamond", piece: "triple-necklace", room: "gold", still: true, tall: true,
    about: "Three fine chains worn as one: a single diamond, a diamond flower and a pear-shaped drop." },
  { id: "c9", name: "Rose Gold Diamond Blossom Ring Set", kind: "Rings", price: 112000, metal: "Rose Gold", stone: "Diamond", piece: "blossom-set", room: "gold", still: true,
    about: "A diamond flower in full bloom, with a leafy diamond band to wear beside it." },
  { id: "c10", name: "Rose Gold Diamond Rivière Bangle", kind: "Bracelets", price: 56400, metal: "Rose Gold", stone: "Diamond", piece: "riviere-bangle", room: "gold", still: true,
    about: "A polished rose gold bangle with one unbroken row of round diamonds across the front." },
  { id: "c11", name: "Rose Gold Diamond Flower Studs", kind: "Earrings", price: 12800, metal: "Rose Gold", stone: "Diamond", piece: "flower-studs", room: "gold", still: true,
    about: "Five-petal flowers of diamond, each petal outlined in smaller stones." },
  { id: "c12", name: "Diamond Pavé Gold Signet Ring", kind: "Rings", price: 38500, metal: "Yellow Gold", stone: "Diamond", piece: "pave-signet", room: "gold", still: true,
    about: "A classic signet in polished yellow gold, its square face covered in diamonds." },
  { id: "c13", name: "Étoile Diamond Drop Earrings", kind: "Earrings", price: 62900, metal: "White Gold", stone: "Diamond", piece: "etoile-white", room: "gold", still: true,
    about: "The Étoile star and pear-shaped drop in cool white gold." },
  { id: "c14", name: "Rose Gold Diamond Arrow Cuff Bracelet", kind: "Bracelets", price: 24600, metal: "Rose Gold", stone: "Diamond", piece: "arrow-cuff", room: "gold", still: true,
    about: "An open cuff where an arrow’s tip and feathers meet at the front, both set with diamonds." },
];
export const byPiece = (piece) => products.find((p) => p.piece === piece);
export const kinds = ["All", "Rings", "Necklaces", "Earrings", "Bracelets"];
export const formatPrice = (n) => "₹" + n.toLocaleString("en-IN");

export const metals = { Yellow: "#f4b95e", Rose: "#f2ab92", White: "#f3f1ef", Silver: "#f4f6f8" };
// Light that survives a trip through the stone.
export const stones = { Diamond: "#ffffff", Emerald: "#2fc27f", Ruby: "#f0264d", Sapphire: "#3c6cf5" };
// The same stones as quiet, matte dots on the buttons; the gems themselves keep their fire.
export const stoneDots = { Diamond: "#ffffff", Emerald: "#7f9d8a", Ruby: "#b0707a", Sapphire: "#7d8eae" };

// One chocolate family, lit to suit the metal in front of it.
// [centre of the room, edge of the room, text colour, light behind the piece]
export const ROOMS = {
  gold: ["#fbe9dc", "#f1d5c0", "#43200d", "#fff9f1"],
  ember: ["#f8e1cd", "#e9c6a9", "#43200d", "#fff4e4"],
  rose: ["#fbe5d8", "#f0cdb8", "#47200f", "#fff7f0"],
  pearl: ["#f8efe5", "#ead9c8", "#40230f", "#fffdf9"],
  smoke: ["#f6e8da", "#e8d0ba", "#3d2110", "#fffaf3"],
};
