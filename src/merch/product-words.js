// The words of a product's page that are its own (the rest are the shop's, in words.js). English, and Romanian
// with "tu". A collection's short name, on the design chooser's tabs, is the same in both languages.
const TABS = { ibsb: 'IBSB', transilvania: 'Transilvania', muntenia: 'Muntenia', dobrogea: 'Dobrogea' };
export const PW = {
  en: {
    withDesign: (design) => `with the ${design} design`, designHint: 'Choose another one to see it on this product.', designTabs: 'The collection of the designs shown', tab: TABS, chosen: 'chosen',
    model: 'Phone model', about: 'About this product', more: 'More with this design', needSize: 'Choose a size first.',
    added: 'Added to your basket.', seeBasket: 'See the basket', toPicture: 'Back to the picture',
  },
  ro: {
    withDesign: (design) => `cu designul ${design}`, designHint: 'Alege altul ca să-l vezi pe acest produs.', designTabs: 'Colecția designurilor arătate', tab: TABS, chosen: 'ales',
    model: 'Modelul telefonului', about: 'Despre produs', more: 'Mai multe cu acest design', needSize: 'Alege mai întâi o mărime.',
    added: 'Adăugat în coș.', seeBasket: 'Vezi coșul', toPicture: 'Înapoi la poză',
  },
};
