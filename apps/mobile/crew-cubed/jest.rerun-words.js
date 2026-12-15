// [CREW-CUBED] Rerun's phone tests read Rerun's own English. Crew Cubed's words (Crew Member, Dept., Title Case,
// docs/crew-cubed/crew-dept-words.md) would change thousands of their texts, so they are checked by our own tests
// instead (src/i18n/crew-cubed-building.test.ts), which load the real layer with jest.unmock.
jest.mock('@rerun/contracts', () => ({ ...jest.requireActual('@rerun/contracts'), buildingPack: (pack) => pack }))
