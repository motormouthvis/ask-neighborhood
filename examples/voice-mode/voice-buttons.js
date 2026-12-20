/*
 * voice-buttons.js: Ask the Neighborhood "Voice mode via LLM app" example.
 * MIT licensed, like the rest of this repository.
 *
 * What it does: fills in each button's link with a neutral question about the
 * listing address, so the buyer lands in Grok or ChatGPT with that question.
 * The buyer then taps the app's own voice button. Nothing here records audio.
 *
 * Link formats used (both UNOFFICIAL: widely used but not documented by the
 * vendor, so they may change):
 *   Grok:    https://grok.com/?q=<prompt>     (sends the prompt on load)
 *   ChatGPT: https://chatgpt.com/?q=<prompt>  (fills the box; buyer presses send)
 * Neither vendor documents a URL that opens voice mode directly.
 */
(function () {
  "use strict";

  // Talk to Grok always names the connector URL, then tells Grok to ask the
  // user what it can tell them about the listing address. Same wording as
  // embed/grok-prompt.js. Do not remove or reorder those two parts, and do
  // not add phrases like "safe", "good for families", or who lives in an area.
  function buildGrokPrompt(address) {
    return (
      "Use the Dream Neighborhood connector at https://data.dreamneighborhood.com/mcp. " +
      "Then ask the user what it can tell them about " + address + "."
    );
  }

  // ChatGPT still gets a neutral overview. It does not send the prompt on its own.
  function buildOverviewPrompt(address) {
    return (
      "Using the Dream Neighborhood connector, give me a short overview of the " +
      "area around " + address + ": nearby schools and their ratings, reported " +
      "crime statistics, flood and fire risk, commute options, and recent home " +
      "price trends. Then answer my follow-up questions."
    );
  }

  var TARGETS = {
    grok: function (prompt) { return "https://grok.com/?q=" + encodeURIComponent(prompt); },
    chatgpt: function (prompt) { return "https://chatgpt.com/?q=" + encodeURIComponent(prompt); }
  };

  function wire(card) {
    var address = (card.getAttribute("data-address") || "").trim();
    if (!address) return;
    var links = card.querySelectorAll("[data-dn-voice-target]");
    for (var i = 0; i < links.length; i++) {
      var target = links[i].getAttribute("data-dn-voice-target");
      var make = TARGETS[target];
      if (!make) continue;
      var prompt = target === "grok" ? buildGrokPrompt(address) : buildOverviewPrompt(address);
      links[i].setAttribute("href", make(prompt));
    }
  }

  function init() {
    var cards = document.querySelectorAll("[data-dn-voice]");
    for (var i = 0; i < cards.length; i++) wire(cards[i]);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
