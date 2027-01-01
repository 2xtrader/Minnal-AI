# Minnal AI ⚡

A small Windows voice launcher for Malayalam, English and common Manglish commands. Early alpha, MIT licensed.

## Reference studio

Install stable Rust with Cargo and Node.js, then run `npm ci`, `cargo test`, `cargo build --release` and `node --test`. Start.cmd also builds the native pixel processor when Cargo is on PATH. The Windows overlay uses C#, and the server and speech interface still use Node and Chrome.

1. Expand **Reference studio** and choose a JPEG, WebP or PNG. **Edit locally** works without an AI account. Choose a filter, add text, edit the color and drag text on the preview.
2. For AI layout matching, select ChatGPT via Codex or Gemini. Choose an optional replacement photo, type a request such as “തലക്കെട്ട് അവധിക്കാലം എന്നാക്കി മാറ്റൂ” and choose **Match reference**. While the panel is expanded with a reference selected, Run and automatic voice commands also submit the reference and instructions to the selected provider. Collapse the panel to resume normal commands. The separate replacement photo stays local during analysis.
3. Check the result. Only the text layers are reconstructed. A single flattened background is retained. Erasing original text by blending neighboring pixels works best on solid colors. Busy backgrounds may show artifacts. Supplying a clean replacement photo avoids this step. The preview uses up to 2200 pixels on the long edge.
4. Save PNG or editable PPTX. For direct import, enter an authorized Canva Connect access token with design:content:write permission in the app and choose **Send design to Canva**. This uploads the new PPTX to Canva. Open the returned editor link. No token is saved by Minnal. You can also upload the PPTX yourself. Canva may substitute fonts or adjust layout.

## Start on Windows 10 or 11

1. Install [Node.js 22.12+](https://nodejs.org/) and Google Chrome.
2. [Download the source](https://github.com/2xtrader/Minnal-AI/archive/refs/heads/main.zip), extract it and double-click **Start.cmd**. This builds Minnal.exe locally using the Windows .NET Framework compiler. Keep the files together. Local mode needs no npm install.
3. Choose Auto, മലയാളം or English, tap the waveform and allow microphone access. You can also type and press Enter. Uncheck **Run final voice command** to review transcripts.
4. Minimize the Chrome app window or press **Mini bar**. A small native Windows control bar stays above other windows at the top center. Press **Mic** to speak, **Stop** to cancel or **Open** to return. Allow microphone access in the main window first. Close the main window to quit.
5. Esc is registered globally during active work when available. Stop discards pending responses and cannot reverse a launch or guarantee cancellation of provider usage. If the native build fails, the console fallback has no mini bar.

Codex remaining percentages show primary and secondary windows when reported, refreshed every two minutes while idle. Unknown means unavailable. Gemini shows quota errors on request. No estimated balance is displayed.

**മലയാളം** തിരഞ്ഞെടുക്കുക. മൈക്ക് അമർത്തി “എന്റെ ജിമെയിൽ ഒന്ന് തുറക്കാമോ” എന്നു പറയുക. ശബ്ദം ശരിയായി കിട്ടുന്നില്ലെങ്കിൽ ടൈപ്പ് ചെയ്ത് നോക്കാം.

| Try | Action |
| --- | --- |
| Gmail ഒന്ന് തുറക്കാമോ | Open Gmail |
| യൂട്യൂബിൽ മലയാളം പാട്ട് തിരയൂ | Search YouTube |
| search for Kerala weather | Search Google |
| Calculator thurakku | Start Calculator |
| Open downloads | Open Downloads |

Also supports Chrome, Notepad, Google, YouTube, ChatGPT and Gemini. Opening a website simply navigates to it. Search terms go to the selected search site. For **ChatGPT തുറന്ന് New Chat എടുക്ക്**, Minnal opens ChatGPT and looks for one visible New chat control in the active browser. It checks the site and target again after moving, then invokes the control. Keep Chrome in front and the sidebar visible. The Windows mini bar can also activate named accessible controls. General screen reasoning, arbitrary typing and multi-step tasks are still in development.

## Activate a button or link

Minimize Minnal with the destination window in front, then use the bar mic. Say **click Save** or **Save ഒന്ന് ക്ലിക്ക് ചെയ്യൂ**. Use the exact visible label (up to 24 characters). With one matching Windows UI Automation button or link, the pointer moves to it. Check the target window and action before pressing **Confirm**. Stop or wait 20 seconds to cancel. Focus changes and ambiguous matches cancel the request. Avoid sensitive or irreversible actions. Some apps do not expose accessible controls.

In the main window, disable automatic execution to review recognition alternatives when Chrome supplies them. Speech recognition depends on Chrome, not a custom trained Malayalam model.

## Independent pointer

After a launch, a black arrow with a white outline and green Minnal label glides toward the matching foreground window. This click-through overlay never takes over the mouse. The arrow eases from its previous position and fades after arrival. Launches run independently of the animation. If the destination cannot be matched, the overlay stays hidden. A launch marker indicates the destination, not a click or proof that a page finished loading.

## Optional AI fallback

Local matches run first. For unmatched commands, selecting a provider sends the transcript to it. Review the proposed destination and query before confirming. There is no automatic provider switching.

- **ChatGPT via Codex**. Run Connect-ChatGPT.cmd once. This installs the pinned official Codex CLI and starts login. Choose ChatGPT in the login flow. Minnal uses a separate CODEX_HOME under %LOCALAPPDATA%\MinnalAI\codex. Each request starts an ephemeral read-only Codex process. Cold starts can be slow. Codex eligibility and limits apply independently from ordinary chat. Use Accounts to add, switch or sign out of a ChatGPT profile. Language, provider and active profile persist across restarts.
- **Gemini API**. Choose Gemini and enter an [AI Studio key](https://aistudio.google.com/apikey) in the password field. Use a free-tier project without billing to avoid charges. This uses gemini-3.1-flash-lite and requires model access. Gemini app subscriptions do not set this API quota. In Accounts, choose Verify & save. Minnal checks model access and stores the key using Windows DPAPI for the current user. Forget removes the local copy.

Chrome speech recognition may process audio online even in local mode. Language availability, accuracy and delays vary. Minnal listens on a random loopback port. Keep the console link private. Minnal does not save transcript history. Browser and provider policies apply.

## Development

Run **Minnal.exe --self-test** after building to check native pointer drawing and easing. **Minnal.exe --test-control** checks a temporary test button. **Minnal.exe --test-bar** exercises minimize and restore against a temporary window. Run **node --test** for parser, provider decoding and loopback tests. **node server.js --test-mode** prints a preview URL and disables launches and provider calls. The timing displayed in the UI measures text matching only. Microphone accuracy and end-to-end latency require real device tests.

### Auto speech mode

Auto starts with Chrome Malayalam (India) recognition and interprets familiar English and Manglish phrases too. It requests up to five transcript alternatives. This is a Malayalam-first command selector, not simultaneous audio transcription in two languages. Select English for predominantly English dictation. A supported app name alone can open it. Secondary guesses require confirmation. When a destination prompt appears, use the mic again and say അതെ or വേണ്ട within 30 seconds. Unmatched requests may send the transcript and its alternatives to the chosen AI provider. Local-only mode keeps those out of the AI fallback.

Say **Open Instagram**, **Insta**, **ഇൻസ്റ്റാഗ്രാം തുറക്ക്**, **WhatsApp web**, **Google Drive**, or **യൂറ്റ്യൂബ്**. For sites outside the shortcuts, say or type an explicit host such as **open docs.python.org**. An AI provider can suggest a new site for a clear open request. Automatic brand matching checks the spelling against the hostname, not site ownership. Use an exact domain for sensitive sites. A name that cannot be matched may need clarification.
The compact Windows bar has two rows. Click Control computer, type a request and press Enter, or click the microphone. The lime Open button on the charcoal bar restores the main window. It changes to Stop during a request. The lower row displays provider usage when available.
