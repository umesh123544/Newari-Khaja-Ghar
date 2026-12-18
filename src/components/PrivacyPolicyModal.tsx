import { ShieldCheck, Trash2, X } from 'lucide-react';
import { useState } from 'react';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
  isSignedIn: boolean;
  userEmail?: string | null;
  authBusy?: boolean;
  onDeleteCloudAccount?: () => Promise<void>;
  onResetLocalData?: () => void;
}

export function PrivacyPolicyModal({
  open,
  onClose,
  isSignedIn,
  userEmail,
  authBusy = false,
  onDeleteCloudAccount,
  onResetLocalData,
}: PrivacyPolicyModalProps) {
  const [confirmCloudDelete, setConfirmCloudDelete] = useState(false);
  const [confirmLocalReset, setConfirmLocalReset] = useState(false);

  if (!open) return null;

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Privacy Policy and Data Safety · गोपनीयता नीति"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[92%] rounded-2xl border-2 border-emerald-400/75 bg-[#0b1120] text-slate-100 shadow-[0_24px_60px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 bg-[#101a2e] border-b border-emerald-500/35 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/20 border border-emerald-400/60 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-emerald-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm sm:text-base font-black text-white truncate">
                Privacy Policy &amp; Data Safety · गोपनीयता नीति
              </h2>
              <p className="text-[11px] text-emerald-200/85 truncate">
                Kathmandu City · काठमाडौँ सिटी (Effective 2026)
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 overflow-y-auto overscroll-contain touch-auto space-y-4 text-xs sm:text-sm text-slate-200 leading-relaxed flex-1 min-h-0 select-text">
          <section className="space-y-1.5">
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300">
              1. Information We Collect · हामीले संकलन गर्ने डेटा
            </h3>
            <p>
              <strong>Offline / Guest Mode:</strong> Your game progress (cash, day, weather,
              graphics, touch joystick layout, and player display name) is stored only on your own
              device via browser local storage. No personal data leaves your device in offline solo
              mode.
            </p>
            <p>
              <strong>Optional Google Sign-In &amp; Cloud Save:</strong> If you choose to sign in
              with Google via Firebase Authentication, we store your Firebase User ID (UID), chosen
              display name, cash, day, kills, weather, and public room registry records in Cloud
              Firestore so you can sync progress across devices and appear on the Global Leaderboard.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300">
              2. Online Multiplayer &amp; Live Chat · मल्टिप्लेयर र च्याट
            </h3>
            <p>
              When you join an online room, your chosen display name, avatar color, in-game
              position, vehicle state, and chat messages are relayed in real time to players in the
              same room over encrypted WebSockets. Room chat messages are temporary in server memory
              and are cleared when a room closes. Players can mute or block abusive chat senders
              directly inside the chat drawer, and automatic word filtering masks profanity.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300">
              3. Optional Permissions · अनुमतिहरू
            </h3>
            <p>
              <strong>Microphone (Optional):</strong> Only used if you manually trigger live voice
              transcription inside the Maps &amp; AI studio. Gameplay never records audio in the
              background.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-emerald-300">
              4. Account &amp; Data Deletion · डेटा र खाता मेटाउने अधिकार
            </h3>
            <p>
              You may permanently delete your Cloud Save profile, Global Leaderboard entry,
              created online rooms, and Firebase authentication account at any time directly below
              or inside the Online Hub. Local progress on your device can also be erased immediately.
            </p>
            <p className="text-xs text-slate-300">
              Support / Data Deletion Contact:{' '}
              <span className="font-mono-tabular text-cyan-300">umesh.saral88@gmail.com</span>
            </p>
          </section>

          {/* In-App Data Deletion Controls */}
          <div className="rounded-xl border border-rose-500/45 bg-rose-950/25 p-3.5 space-y-3">
            <div className="text-xs font-black text-rose-200 flex items-center gap-1.5">
              <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Data &amp; Account Management · डेटा र खाता मेटाउनुहोस्</span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="text-xs text-slate-300">
                <div className="font-bold text-white">Local Device Save</div>
                <div className="text-[11px] text-slate-400">
                  Clears cached money, day, and kills stored on this phone/browser.
                </div>
              </div>
              {onResetLocalData &&
                (!confirmLocalReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmLocalReset(true)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-600 text-xs font-bold text-slate-200 cursor-pointer"
                  >
                    Clear Local Data
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onResetLocalData();
                        setConfirmLocalReset(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmLocalReset(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                ))}
            </div>

            {isSignedIn && onDeleteCloudAccount && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-rose-500/30">
                <div className="text-xs text-slate-300 min-w-0">
                  <div className="font-bold text-rose-200">
                    Cloud Account ({userEmail || 'Signed In'})
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Permanently deletes your Cloud Save, Leaderboard rank, Rooms, and Google link.
                  </div>
                </div>
                {!confirmCloudDelete ? (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => setConfirmCloudDelete(true)}
                    className="px-3 py-1.5 rounded-lg bg-rose-700 hover:bg-rose-600 text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    Delete Account &amp; Cloud Data
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        void onDeleteCloudAccount().finally(() => setConfirmCloudDelete(false));
                      }}
                      className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-black cursor-pointer disabled:opacity-60"
                    >
                      {authBusy ? 'Deleting...' : 'Permanently Delete'}
                    </button>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => setConfirmCloudDelete(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-xs font-bold cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="px-4 py-2.5 bg-[#101a2e] border-t border-slate-800 flex items-center justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-[#04141d] text-xs font-black cursor-pointer"
          >
            ठीक छ · Close
          </button>
        </div>
      </div>
    </div>
  );
}
