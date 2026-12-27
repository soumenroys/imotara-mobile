// #354 (owner 28 Dec 2026): the phone top bar's ⋯ and the Imotara pill open things that live inside
// the chat screen (its ⋯ menu, the companion panel). The chat registers them here while it is mounted.
type ChatActions = { openMenu?: () => void; openCompanion?: () => void };
let actions: ChatActions = {};

export function registerChatActions(a: ChatActions): () => void {
    actions = a;
    return () => { if (actions === a) actions = {}; };
}
export function openChatMenu(): void { actions.openMenu?.(); }
export function openChatCompanion(): void { actions.openCompanion?.(); }
