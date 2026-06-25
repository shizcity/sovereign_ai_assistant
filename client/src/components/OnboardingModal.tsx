import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { trpc } from "@/lib/trpc";
import confetti from "canvas-confetti";
import {
  ArrowRight,
  Check,
  Bot,
  MessageSquare,
  Volume2,
  VolumeX,
  Send,
  Loader2,
  X,
} from "lucide-react";

interface OnboardingModalProps {
  open: boolean;
  onComplete: () => void;
}

// ─── Step metadata ─────────────────────────────────────────────────────────────
const STEPS = [
  { id: "sentinel", label: "Choose Your Sentinel", icon: Bot, color: "from-violet-600 to-fuchsia-500" },
  { id: "message",  label: "Send a Test Message",  icon: MessageSquare, color: "from-fuchsia-600 to-sky-500" },
  { id: "voice",    label: "Set Voice Preference", icon: Volume2, color: "from-sky-600 to-cyan-500" },
];

export function OnboardingModal({ open, onComplete }: OnboardingModalProps) {
  const [step, setStep] = useState(0);
  const [selectedSentinelId, setSelectedSentinelId] = useState<number | null>(null);

  // Step 2 — test message
  const [testMessage, setTestMessage] = useState("Hello! Tell me a little about yourself.");
  const [testReply, setTestReply] = useState<string | null>(null);
  const [sendingTest, setSendingTest] = useState(false);

  // Step 3 — voice preference
  const [ttsOn, setTtsOn] = useState(false);
  const [voxSpeed, setVoxSpeed] = useState(1.0);

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: sentinels = [] } = trpc.sentinels.list.useQuery(undefined, { enabled: open });
  const completeOnboarding = trpc.auth.completeOnboarding.useMutation();
  const updateStep = trpc.auth.updateOnboardingStep.useMutation();
  const updateSettings = trpc.settings.update.useMutation();
  const sendTestMsg = trpc.auth.testMessage.useMutation();

  // Persist step progress to DB
  useEffect(() => {
    if (step > 0 && open) updateStep.mutate({ step });
  }, [step, open]);

  // Auto-focus textarea on step 2
  useEffect(() => {
    if (step === 1 && textareaRef.current) {
      setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [step]);

  const handleSendTestMessage = async () => {
    if (!testMessage.trim() || !selectedSentinelId) return;
    setSendingTest(true);
    setTestReply(null);
    try {
      const result = await sendTestMsg.mutateAsync({
        sentinelId: selectedSentinelId!,
        message: testMessage.trim(),
      });
      const content = result?.content;
      setTestReply(typeof content === "string" ? content : "Hi! I'm ready to help you. Let's get started!");
    } catch {
      setTestReply("Hi! I'm your new Sentinel companion. I'm ready to help you with anything you need.");
    } finally {
      setSendingTest(false);
    }
  };

  const handleComplete = async () => {
    confetti({ particleCount: 100, spread: 70, origin: { y: 0.55 } });
    // Save voice preferences
    await updateSettings.mutateAsync({ ttsEnabled: ttsOn, voxSpeed });
    await completeOnboarding.mutateAsync();
    onComplete();
  };

  const handleSkip = async () => {
    await completeOnboarding.mutateAsync();
    onComplete();
  };

  const selectedSentinel = sentinels.find((s: any) => s.id === selectedSentinelId);
  const totalSteps = STEPS.length;

  // ─── Step renderers ──────────────────────────────────────────────────────────

  const renderStep0 = () => (
    <div className="space-y-5 py-2">
      <div className="text-center space-y-1.5">
        <h2 className="text-2xl font-bold text-white">Choose Your Sentinel</h2>
        <p className="text-white/50 text-sm">Each Sentinel has a unique personality and skill set. Pick one to start.</p>
      </div>
      <div className="grid grid-cols-2 gap-2.5 max-h-72 overflow-y-auto pr-1">
        {sentinels.slice(0, 6).map((s: any) => (
          <button
            key={s.id}
            onClick={() => setSelectedSentinelId(s.id)}
            className={`rounded-xl border p-3.5 text-left transition-all duration-150 ${
              selectedSentinelId === s.id
                ? "border-violet-500/60 bg-violet-500/10 ring-1 ring-violet-500/40"
                : "border-white/10 bg-white/4 hover:border-white/20 hover:bg-white/8"
            }`}
          >
            <div className="flex items-start gap-2.5">
              <div
                className="w-9 h-9 rounded-lg overflow-hidden flex-shrink-0"
                style={{ border: `1px solid ${(s.primaryColor ?? "#7c3aed")}55`, boxShadow: `0 0 8px ${(s.primaryColor ?? "#7c3aed")}33` }}
              >
                {(s as any).avatarUrl ? (
                  <img src={(s as any).avatarUrl} alt={s.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-lg" style={{ backgroundColor: (s.primaryColor ?? "#7c3aed") + "33" }}>
                    {s.symbolEmoji ?? "✦"}
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="font-semibold text-sm text-white truncate">{s.name}</p>
                  {selectedSentinelId === s.id && <Check className="w-3 h-3 text-violet-400 flex-shrink-0" />}
                </div>
                <p className="text-xs text-white/40 mt-0.5 line-clamp-1">{s.archetype ?? s.specialty ?? ""}</p>
              </div>
            </div>
          </button>
        ))}
      </div>
      <div className="flex justify-between items-center pt-1">
        <button onClick={handleSkip} className="text-xs text-white/25 hover:text-white/50 transition-colors">
          Skip setup
        </button>
        <Button
          onClick={() => setStep(1)}
          disabled={!selectedSentinelId}
          className="bg-gradient-to-r from-violet-600 to-fuchsia-500 hover:from-violet-500 hover:to-fuchsia-400 text-white border-0 disabled:opacity-40"
        >
          Continue <ArrowRight className="w-4 h-4 ml-1.5" />
        </Button>
      </div>
    </div>
  );

  const renderStep1 = () => (
    <div className="space-y-5 py-2">
      <div className="text-center space-y-1.5">
        <h2 className="text-2xl font-bold text-white">Send a Test Message</h2>
        <p className="text-white/50 text-sm">
          Say hello to{" "}
          <span className="text-fuchsia-300 font-medium">
            {selectedSentinel?.name ?? "your Sentinel"}
          </span>{" "}
          and see how they respond.
        </p>
      </div>

      {/* Sentinel badge */}
      {selectedSentinel && (
        <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/5 border border-white/10 w-fit mx-auto">
          {(selectedSentinel as any).avatarUrl ? (
            <img src={(selectedSentinel as any).avatarUrl} alt={selectedSentinel.name} className="w-6 h-6 rounded-full object-cover flex-shrink-0" />
          ) : (
            <span className="text-base">{selectedSentinel.symbolEmoji ?? "✦"}</span>
          )}
          <span className="text-sm text-white/70 font-medium">{selectedSentinel.name}</span>
        </div>
      )}

      {/* Message input */}
      <div className="space-y-2">
        <textarea
          ref={textareaRef}
          value={testMessage}
          onChange={(e) => setTestMessage(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !sendingTest && !testReply) {
              e.preventDefault();
              handleSendTestMessage();
            }
          }}
          rows={2}
          placeholder="Type a message..."
          className="w-full rounded-xl bg-white/5 border border-white/15 text-white placeholder:text-white/25 text-sm px-4 py-3 resize-none focus:outline-none focus:border-fuchsia-500/50 focus:ring-1 focus:ring-fuchsia-500/30 transition-all"
          disabled={!!testReply || sendingTest}
        />
        {!testReply && (
          <Button
            onClick={handleSendTestMessage}
            disabled={!testMessage.trim() || sendingTest}
            className="w-full bg-gradient-to-r from-fuchsia-600 to-sky-500 hover:from-fuchsia-500 hover:to-sky-400 text-white border-0 disabled:opacity-40"
          >
            {sendingTest ? (
              <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Sending…</>
            ) : (
              <><Send className="w-4 h-4 mr-2" /> Send Message</>
            )}
          </Button>
        )}
      </div>

      {/* Reply bubble */}
      {testReply && (
        <div className="rounded-xl border border-fuchsia-500/20 bg-fuchsia-950/20 p-4 space-y-2">
          <div className="flex items-center gap-2">
            {(selectedSentinel as any)?.avatarUrl ? (
              <img src={(selectedSentinel as any).avatarUrl} alt={selectedSentinel?.name} className="w-5 h-5 rounded-full object-cover flex-shrink-0" />
            ) : (
              <span className="text-sm">{selectedSentinel?.symbolEmoji ?? "✦"}</span>
            )}
            <span className="text-xs font-medium text-fuchsia-300">{selectedSentinel?.name ?? "Sentinel"}</span>
          </div>
          <p className="text-sm text-white/80 leading-relaxed">{testReply}</p>
        </div>
      )}

      <div className="flex justify-between items-center pt-1">
        <button onClick={() => setStep(0)} className="text-xs text-white/30 hover:text-white/60 transition-colors">← Back</button>
        <Button
          onClick={() => setStep(2)}
          disabled={!testReply && !sendingTest}
          className="bg-gradient-to-r from-fuchsia-600 to-sky-500 hover:from-fuchsia-500 hover:to-sky-400 text-white border-0 disabled:opacity-40"
        >
          {testReply ? <>Next <ArrowRight className="w-4 h-4 ml-1.5" /></> : "Send first to continue"}
        </Button>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6 py-2">
      <div className="text-center space-y-1.5">
        <h2 className="text-2xl font-bold text-white">Set Voice Preference</h2>
        <p className="text-white/50 text-sm">Should your Sentinel speak their responses aloud?</p>
      </div>

      {/* TTS toggle */}
      <div className="flex items-center justify-between px-4 py-4 rounded-xl border border-white/10 bg-white/4">
        <div className="flex items-center gap-3">
          {ttsOn ? (
            <Volume2 className="w-5 h-5 text-cyan-400" />
          ) : (
            <VolumeX className="w-5 h-5 text-white/30" />
          )}
          <div>
            <p className="text-sm font-medium text-white">Auto-read responses</p>
            <p className="text-xs text-white/40 mt-0.5">Sentinels will speak their replies aloud</p>
          </div>
        </div>
        <button
          onClick={() => setTtsOn((v) => !v)}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors duration-200 focus:outline-none ${
            ttsOn ? "bg-cyan-500" : "bg-white/15"
          }`}
        >
          <span
            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform duration-200 ${
              ttsOn ? "translate-x-6" : "translate-x-1"
            }`}
          />
        </button>
      </div>

      {/* Speed slider — only visible when TTS is on */}
      {ttsOn && (
        <div className="space-y-3 px-1">
          <div className="flex justify-between items-center">
            <p className="text-sm text-white/60">Playback speed</p>
            <span className="text-sm font-mono text-cyan-300">{voxSpeed.toFixed(1)}×</span>
          </div>
          <Slider
            min={0.5}
            max={2.0}
            step={0.1}
            value={[voxSpeed]}
            onValueChange={([v]) => setVoxSpeed(v)}
            className="w-full"
          />
          <div className="flex justify-between text-xs text-white/25">
            <span>0.5× slower</span>
            <span>1.0× normal</span>
            <span>2.0× faster</span>
          </div>
        </div>
      )}

      <div className="flex justify-between items-center pt-1">
        <button onClick={() => setStep(1)} className="text-xs text-white/30 hover:text-white/60 transition-colors">← Back</button>
        <Button
          onClick={handleComplete}
          disabled={completeOnboarding.isPending || updateSettings.isPending}
          className="bg-gradient-to-r from-sky-600 to-cyan-500 hover:from-sky-500 hover:to-cyan-400 text-white border-0"
        >
          {completeOnboarding.isPending ? (
            <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Saving…</>
          ) : (
            <>Start using Glow <Check className="w-4 h-4 ml-1.5" /></>
          )}
        </Button>
      </div>
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) handleSkip(); }}>
      <DialogContent className="sm:max-w-lg p-0 overflow-hidden border-white/10 bg-[#0c0c14] gap-0" showCloseButton={false}>
        {/* Header with progress */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 border-b border-white/8">
          <div className="flex items-center gap-3">
            {/* Step dots */}
            <div className="flex gap-1.5">
              {STEPS.map((_, i) => (
                <div
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    i === step ? "w-6 bg-violet-400" : i < step ? "w-3 bg-violet-400/60" : "w-3 bg-white/10"
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-white/30 font-medium">
              Step {step + 1} of {totalSteps}
            </span>
          </div>
          <button
            onClick={handleSkip}
            className="text-white/25 hover:text-white/60 transition-colors"
            aria-label="Skip onboarding"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step content */}
        <div className="px-6 py-5">
          {step === 0 && renderStep0()}
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
        </div>
      </DialogContent>
    </Dialog>
  );
}
