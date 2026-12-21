// Topic chips for the on-page Ask card. MIT, like the rest of this repository.
//
// The card renders this list, in this order, and it does not change when a
// buyer asks about one topic more than another. Summary is the first chip.
// The first six show; the rest sit behind "more". The embed uses the same
// labels, with Walk & bike named walkbike to match the production widget.

export const CHIPS_SHOWN = 6;

export const CHIPS = [
  { id: "summary", label: "Summary", question: "Give me a summary of this neighborhood." },
  { id: "demographics", label: "Demographics", question: "What's the population and age picture here?" },
  { id: "people", label: "Education & employment", question: "What are education and jobs like here?" },
  { id: "safety", label: "Crime", question: "What's crime like here?" },
  { id: "history", label: "City information", question: "Tell me about this city." },
  { id: "schools", label: "Schools", question: "What are the schools like?" },
  { id: "market", label: "Housing & market", question: "What's the housing market like?" },
  { id: "amenities", label: "What's nearby", question: "What's nearby?" },
  { id: "walk", label: "Walk & bike", question: "How far is it to walk or bike to everyday places?" },
  { id: "risk", label: "Flood & fire risk", question: "What's the flood and fire risk?" },
  { id: "similar", label: "Similar neighborhoods", question: "Which neighborhoods are similar to this one?" },
];

export const CHIP_IDS = CHIPS.map((c) => c.id);
export const CHIP_LABELS = CHIPS.map((c) => c.label);

// id -> [label, question], which is how both cards look a chip up.
export const CHIP = Object.fromEntries(CHIPS.map((c) => [c.id, [c.label, c.question]]));

// Topics after Summary, in the locked order. Compare and Settings are not topics.
export function topicOrder() {
  return CHIP_IDS.filter((id) => id !== "summary");
}
