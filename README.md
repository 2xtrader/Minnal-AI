# Minnal AI ⚡

A small Windows voice launcher for Malayalam, English and common Manglish commands. Early alpha, MIT licensed.

## Start on Windows 10 or 11

1. Install [Node.js 22.12+](https://nodejs.org/) and Google Chrome.
2. [Download the source](https://github.com/2xtrader/Minnal-AI/archive/refs/heads/main.zip), extract it and double-click **Start.cmd**. Local mode needs no npm install.
3. Choose മലയാളം or English, tap the waveform and allow microphone access. You can also type and press Enter. Uncheck **Run final voice command** to review transcripts.
4. Esc cancels listening or discards a pending response while the window has focus. It cannot reverse a launch or guarantee cancellation of provider usage. Close the console to stop the server.

**മലയാളം** തിരഞ്ഞെടുക്കുക. മൈക്ക് അമർത്തി “എന്റെ ജിമെയിൽ ഒന്ന് തുറക്കാമോ” എന്നു പറയുക. ശബ്ദം ശരിയായി കിട്ടുന്നില്ലെങ്കിൽ ടൈപ്പ് ചെയ്ത് നോക്കാം.

| Try | Action |
| --- | --- |
| Gmail ഒന്ന് തുറക്കാമോ | Open Gmail |
| യൂട്യൂബിൽ മലയാളം പാട്ട് തിരയൂ | Search YouTube |
| search for Kerala weather | Search Google |
| Calculator thurakku | Start Calculator |
| Open downloads | Open Downloads |

Also supports Chrome, Notepad, Google, YouTube, ChatGPT and Gemini. Opening a website simply navigates to it. Search terms go to the selected search site. Only one action per request. No arbitrary screen reading, clicking or typing yet.

## Optional AI fallback

Local matches run first. For unmatched commands, selecting a provider sends the transcript to it. Review the proposed destination and query before confirming. There is no automatic provider switching.

- **ChatGPT via Codex**. Run Connect-ChatGPT.cmd once. This installs the pinned official Codex CLI and starts login. Choose ChatGPT in the login flow. Minnal uses a separate CODEX_HOME under %LOCALAPPDATA%\MinnalAI\codex. Each request starts an ephemeral read-only Codex process. Cold starts can be slow. Codex eligibility and limits apply independently from ordinary chat. To disconnect, set CODEX_HOME to that same path in your terminal and run npx codex logout from this folder.
- **Gemini API**. Choose Gemini and enter an [AI Studio key](https://aistudio.google.com/apikey) in the password field. Use a free-tier project without billing to avoid charges. This uses gemini-3.1-flash-lite and requires model access. Gemini app subscriptions do not set this API quota. The key stays in memory and is cleared from the field when changing provider.

Chrome speech recognition may process audio online even in local mode. Language availability, accuracy and delays vary. Minnal listens on a random loopback port. Keep the console link private. Minnal does not save transcript history. Browser and provider policies apply.

## Development

Run **node --test** for parser, provider decoding and loopback tests. **node server.js --test-mode** prints a preview URL and disables launches and provider calls. The timing displayed in the UI measures text matching only. Microphone accuracy and end-to-end latency require real device tests.
