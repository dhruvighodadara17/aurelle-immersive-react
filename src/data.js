// `piece` selects the 3D model, `room` the colour behind it (see ROOMS).
export const products = [
  { id: 7, name: "Soleil Solitaire Ring", kind: "Rings", price: 165000, metal: "18K Yellow Gold", stone: "Diamond", piece: "solitaire", tone: "Yellow", room: "gold", feature: true,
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
export const byPiece = (piece) => products.find((p) => p.piece === piece);
export const kinds = ["All", "Rings", "Necklaces", "Earrings", "Bracelets"];
export const formatPrice = (n) => "₹" + n.toLocaleString("en-IN");

export const metals = { Yellow: "#f4b95e", Rose: "#f2ab92", White: "#f3f1ef", Silver: "#f4f6f8" };
// Light that survives a trip through the stone.
export const stones = { Diamond: "#ffffff", Emerald: "#2fc27f", Ruby: "#f0264d", Sapphire: "#3c6cf5" };

// One chocolate family, lit to suit the metal in front of it.
// [centre of the room, edge of the room, text colour, light behind the piece]
export const ROOMS = {
  gold: ["#fbe9dc", "#f1d5c0", "#43200d", "#fff9f1"],
  ember: ["#f8e1cd", "#e9c6a9", "#43200d", "#fff4e4"],
  rose: ["#fbe5d8", "#f0cdb8", "#47200f", "#fff7f0"],
  pearl: ["#f8efe5", "#ead9c8", "#40230f", "#fffdf9"],
  smoke: ["#f6e8da", "#e8d0ba", "#3d2110", "#fffaf3"],
};
