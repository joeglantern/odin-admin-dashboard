const LIMIT = 80;
const places = { all: "Everything", bench: "On the bench", waiting: "Needs a part", ready: "Ready to collect" };

const $ = (selector) => document.querySelector(selector);
const tags = $(".tags");
const search = $("#search");
const box = $("#box");
const form = $("#new-repair");
const textFields = [$("#name"), $("#fault"), $("#by")];

const status = (tag) => tag.querySelector("select").value;
const name = (tag) => tag.querySelector(".item").textContent;
const place = () => (Object.hasOwn(places, location.hash.slice(1)) ? location.hash.slice(1) : "all");
const plain = (text) => text.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’‘]/g, "'").toLowerCase().trim();

function say(text) {
  $("#said").textContent = text;
}

// The page is the only record: every count and filter is read from the tags themselves.
function draw() {
  const here = place();
  const query = plain(search.value);
  const all = [...tags.children];
  let shown = 0;

  for (const tag of all) {
    const words = plain([".item", ".fault", ".by span"].map((part) => tag.querySelector(part).textContent).join(" "));
    tag.hidden = !((here === "all" || status(tag) === here) && words.includes(query));
    if (!tag.hidden) shown += 1;
    tag.querySelector(".hang use").setAttribute("href", `#hang-${status(tag)}`);
  }

  for (const link of document.querySelectorAll(".places a")) {
    const key = link.hash.slice(1);
    link.querySelector(".number").textContent = key === "all" ? all.length : all.filter((tag) => status(tag) === key).length;
    if (key === here) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }

  $("#place").textContent = places[here];
  $("#none").hidden = shown > 0;
  $("#print").hidden = shown === 0;
  $("#clear").hidden = query === "";
  $("#none-text").textContent = query === ""
    ? "Nothing here right now."
    : `No repair matches “${search.value.trim()}”${here === "all" ? "" : ` in ${places[here]}`}.`;
  return shown;
}

tags.addEventListener("change", (event) => {
  const tag = event.target.closest(".tag");
  const label = event.target.selectedOptions[0].textContent;
  const neighbour = [...tags.children].filter((other) => !other.hidden && other !== tag)[0];
  draw();
  say(`${name(tag)}: ${label}.`);
  // A tag that leaves this list takes the focus with it, so move the focus to what is left.
  if (tag.hidden) (neighbour?.querySelector("select") ?? $(".places a[aria-current]")).focus();
});

tags.addEventListener("click", (event) => {
  const pin = event.target.closest(".pin");
  if (!pin) return;
  const tag = pin.closest(".tag");
  const pinned = pin.getAttribute("aria-pressed") !== "true";
  pin.setAttribute("aria-pressed", pinned);
  const firstLoose = [...tags.children].find((other) => other !== tag && other.querySelector(".pin").getAttribute("aria-pressed") === "false");
  if (pinned) tags.prepend(tag);
  else tags.insertBefore(tag, firstLoose ?? null);
  pin.focus();
  tag.scrollIntoView({ block: "nearest" });
  say(pinned ? `${name(tag)} pinned to the top.` : `${name(tag)} unpinned.`);
});

search.addEventListener("input", () => {
  const shown = draw();
  say(shown === 1 ? "1 repair" : `${shown} repairs`);
});

$("#clear").addEventListener("click", () => {
  search.value = "";
  draw();
  search.focus();
});

window.addEventListener("hashchange", draw);
$("#print").addEventListener("click", () => window.print());

/* The popup */
const asks = { name: "Type what the item is, such as “Fan”.", fault: "Say what’s wrong, in a few words.", by: "Type their name." };

function check(field) {
  const value = field.value.trim();
  const count = [...value].length;
  let message = "";
  if (!value) message = asks[field.id];
  else if (count > LIMIT) message = `That’s ${count} characters. Use ${LIMIT} or fewer so it fits on the tag.`;
  const line = $(`#${field.id}-error`);
  line.textContent = message;
  line.hidden = !message;
  if (message) field.setAttribute("aria-invalid", "true");
  else field.removeAttribute("aria-invalid");
  return message;
}

for (const field of textFields) {
  field.addEventListener("change", () => check(field));
  field.addEventListener("input", () => field.hasAttribute("aria-invalid") && check(field));
}

form.noValidate = true;
$("#add").addEventListener("click", () => box.showModal());
// What was typed stays in the popup, so closing it by accident loses nothing.
$("#cancel").addEventListener("click", () => box.close());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const wrong = textFields.filter(check);
  if (wrong.length) {
    wrong[0].focus();
    return;
  }

  // Copying a tag and setting textContent means typed text can never become markup.
  const tag = tags.firstElementChild.cloneNode(true);
  const [item, fault, by] = textFields.map((field) => field.value.trim());
  tag.querySelector(".thing use").setAttribute("href", `#${$("#kind").value}`);
  tag.querySelector(".item").textContent = item;
  tag.querySelector(".fault").textContent = fault;
  tag.querySelector(".by span").textContent = by;
  tag.querySelector("select").setAttribute("aria-label", `Status of ${item}`);
  tag.querySelector("select").value = "bench";
  const pin = tag.querySelector(".pin");
  pin.setAttribute("aria-label", `Pin ${item} to the top`);
  pin.setAttribute("aria-pressed", "false");
  const firstLoose = [...tags.children].find((other) => other.querySelector(".pin").getAttribute("aria-pressed") === "false");
  tags.insertBefore(tag, firstLoose ?? null);

  form.reset();
  box.close();
  search.value = "";
  // The new tag has to be in view, whichever list was open.
  if (place() !== "all" && place() !== "bench") history.pushState(null, "", "#bench");
  draw();
  tag.scrollIntoView({ block: "nearest" });
  tag.querySelector("select").focus();
  say(`${item} added.`);
});

draw();
