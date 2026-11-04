// Stands in for `claude -p` in tests: reads the prompt on stdin, groups chats by keyword, and invents one chat id.
let input = "";
for await (const b of process.stdin) input += b;
const rows = input
  .slice(input.indexOf("Chat list:"))
  .split("\n")
  .filter((l) => /^c\d+ \| /.test(l))
  .map((l) => {
    const [id, date, where, title] = l.split(" | ");
    return { id, date, where, title, line: l.toLowerCase() };
  });
const idea = (title, word, stage, has_code) => {
  const hits = rows.filter((r) => r.line.includes(word));
  const last = hits.at(-1); // cite a later chat on purpose: the check must still date the idea from the earliest
  return { title, chats: hits.map((r) => r.id), source_chat: last.title, first_mentioned: last.date, stage, has_code, cause_of_death: stage === "live" ? null : "scope_grew" };
};
const reply = {
  deployership: "history/v1",
  ideas: [
    idea("Recipe scaler", "recipe", "building", true),
    idea("Pomodoro menu bar timer", "pomodoro", "chat", false),
    { title: "Ghost", chats: ["c99"], source_chat: "Nope", first_mentioned: "2026-01-01", stage: "chat", has_code: false, cause_of_death: "never_left_chat" },
  ],
};
console.log("Here are your ideas:\n```json\n" + JSON.stringify(reply) + "\n```");
