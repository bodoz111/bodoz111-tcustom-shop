// Which picture leads a product's colour. The first picture of a colour is the one the lists show, and with them the
// cart, the payment page, the e-mails, the feed and the search engines. A list reads as one only when all its pictures
// are of one sort, so the first is always a picture on a plain light ground (the product alone, or somebody wearing it
// before a white wall), never one in a setting (a gym, a room): the importer asked for this on 16 December 2026, the
// day the shop opened ("nu mai pune imagini cu fundal lângă imagini fără fundal").
//
// Printful's names do not say reliably what a picture's ground is, and a Worker cannot read a JPEG's pixels, so the
// pictures are looked at in the importer's browser, on Merch → Produse (src/fundal.js): it finds the first picture
// of each colour with a plain ground and tells the admin, which moves it to the front. What was decided is kept in
// product.ground = { <colour>: { of, plain, by } }: "of" is the list of pictures the decision was made for (pictures
// made again are looked at again), "plain" whether the first has a plain ground, "by" who chose: 'ochi' the browser,
// 'mana' the importer, who may put any picture first (the vest's back came first, where the logo is not).

export const signOf = (urls) => (urls || []).join('|');

// the colours whose pictures have not been looked at since they were made: [{ key, colour, urls }]
export function unsorted(products) {
  return products.flatMap((p) => Object.entries(p.images || {}).filter(([colour, urls]) => urls?.length && p.ground?.[colour]?.of !== signOf(urls)).map(([colour, urls]) => ({ key: p.key, colour, urls })));
}
// the products that have a colour with no plain picture at all: their tiles cannot match the others
export const unplain = (products) => products.filter((p) => Object.entries(p.images || {}).some(([colour, urls]) => urls?.length && p.ground?.[colour]?.of === signOf(urls) && !p.ground[colour].plain));

// Puts picture number "index" (from 0) first among those of a colour and notes the decision. "of" is the list the
// decision was made for: when the pictures are no longer those, nothing is done (they were made again meanwhile).
// index -1 says that none has a plain ground: the order stays and the colour counts as looked at.
// Gives true when the product was changed.
export function leadWith(product, colour, index, { of = '', plain = true, by = 'ochi' } = {}) {
  const urls = product.images?.[colour];
  if (!urls?.length || (of && signOf(urls) !== of) || !Number.isInteger(index) || index < -1 || index >= urls.length) return false;
  const next = index > 0 ? [urls[index], ...urls.filter((_, n) => n !== index)] : urls;
  product.images = { ...product.images, [colour]: next };
  product.ground = { ...product.ground, [colour]: { of: signOf(next), plain: index >= 0 && plain, by } };
  return true;
}
