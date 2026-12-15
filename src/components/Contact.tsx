import { Turnstile } from "@marsidev/react-turnstile";
import { AnimatePresence, motion } from "framer-motion";
import { Mail, MapPin, MessageSquare, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import { profile, socials } from "@/data/portfolio";
import { Reveal } from "./ui/Reveal";
import { SectionHeading } from "./ui/SectionHeading";

const inputClass =
  "w-full rounded-xl border border-border bg-background/70 px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground/70 outline-none transition-all focus:border-primary/60 focus:ring-4 focus:ring-primary/15";

const projectUrl = import.meta.env.VITE_SUPABASE_URL?.trim().replace(/\/+$/, "");
const apiKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
const databaseEnabled = Boolean(projectUrl && apiKey);

export function Contact() {
  const [form, setForm] = useState({ name: "", email: "", subject: "", message: "" });
  const [sent, setSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");
  const [challenge, setChallenge] = useState(0);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);

  const update = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setSent(false);
    setError("");
    setForm((f) => ({ ...f, [key]: e.target.value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!projectUrl || !apiKey || !captchaToken || sending) return;
    const website = new FormData(e.currentTarget).get("website");
    if (website) return;
    setSent(false);
    setError("");
    const enquiry = {
      name: form.name.trim(),
      email: form.email.trim(),
      subject: form.subject.trim(),
      message: form.message.trim(),
    };
    if (Object.values(enquiry).some(value => !value)) {
      setError("Please complete all four fields.");
      return;
    }
    setSending(true);
    try {
      const response = await fetch(`${projectUrl}/functions/v1/submit-contact`, {
        method: "POST",
        headers: {
          apikey: apiKey,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ...enquiry, website, captchaToken }),
      });
      if (response.status === 429) {
        setError("Too many submissions. Please wait 15 minutes before trying again.");
        return;
      }
      if (response.status === 400) {
        setError("Check your details and complete verification again.");
        return;
      }
      if (response.status !== 201 || (await response.json()).success !== true) {
        throw new Error("Insert not confirmed");
      }
      setSent(true);
      setForm({ name: "", email: "", subject: "", message: "" });
    } catch {
      setError("I couldn’t confirm receipt. Please try again or contact me by email.");
    } finally {
      setSending(false);
      setCaptchaToken(null);
      setChallenge(value => value + 1);
    }
  };

  return (
    <section id="contact" className="relative overflow-hidden py-24 md:py-32">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="glow-primary absolute -bottom-40 left-1/2 h-[600px] w-[900px] -translate-x-1/2 rounded-full blur-3xl" />
      </div>

      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          eyebrow="Contact"
          title="Let's build better"
          highlight="learning together."
          description="Interested in virtual labs, a workshop for your institution or a research collaboration? I'd love to hear from you."
        />

        <div className="grid gap-8 lg:grid-cols-12 lg:gap-12">
          {/* Info */}
          <Reveal direction="left" className="lg:col-span-5">
            <div className="space-y-4">
              <InfoCard
                icon={<Mail className="h-5 w-5" />}
                label="Email"
                value={profile.email}
                href={`mailto:${profile.email}`}
              />
              <InfoCard
                icon={<MapPin className="h-5 w-5" />}
                label="Location"
                value={`${profile.workLocation} · ${profile.location}`}
              />
              <InfoCard
                icon={<MessageSquare className="h-5 w-5" />}
                label="Open to"
                value="Workshops · Collaborations · Consulting on virtual labs"
              />
            </div>

            <div className="mt-8">
              <p className="mb-3 text-xs font-semibold tracking-wider text-muted-foreground uppercase">Find me on</p>
              <div className="flex flex-wrap gap-3">
                {socials.map(({ label, href, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target={href.startsWith("http") ? "_blank" : undefined}
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-4 py-2 text-sm font-medium text-muted-foreground transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:text-primary"
                  >
                    <Icon className="h-4 w-4" size={16} />
                    {label}
                  </a>
                ))}
              </div>
            </div>
          </Reveal>

          {/* Form */}
          <Reveal direction="right" delay={0.1} className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              className="glass relative overflow-hidden rounded-3xl p-6 shadow-xl shadow-black/5 md:p-8"
            >
              <div className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full bg-primary/10 blur-3xl" />

              <div className="relative grid gap-5 sm:grid-cols-2">
                <div>
                  <label htmlFor="name" className="mb-1.5 block text-sm font-medium text-foreground">
                    Name
                  </label>
                  <input
                    id="name"
                    maxLength={150}
                    readOnly={sending}
                    required
                    value={form.name}
                    onChange={update("name")}
                    placeholder="Your name"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-foreground">
                    Email
                  </label>
                  <input
                    id="email"
                    maxLength={254}
                    readOnly={sending}
                    type="email"
                    required
                    value={form.email}
                    onChange={update("email")}
                    placeholder="you@example.com"
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="subject" className="mb-1.5 block text-sm font-medium text-foreground">
                    Subject
                  </label>
                  <input
                    id="subject"
                    maxLength={255}
                    required
                    readOnly={sending}
                    value={form.subject}
                    onChange={update("subject")}
                    placeholder="Workshop request, collaboration, ..."
                    className={inputClass}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="message" className="mb-1.5 block text-sm font-medium text-foreground">
                    Message
                  </label>
                  <textarea
                    id="message"
                    maxLength={5000}
                    readOnly={sending}
                    required
                    rows={5}
                    value={form.message}
                    onChange={update("message")}
                    placeholder="Tell me a little about what you have in mind…"
                    className={`${inputClass} resize-none`}
                  />
                </div>
              </div>

              <div style={{ display: "none" }}>
                <input type="text" name="website" autoComplete="off" tabIndex={-1} />
              </div>

              {databaseEnabled && <Turnstile
                key={challenge}
                className="relative mt-5"
                siteKey={import.meta.env.VITE_TURNSTILE_SITE_KEY}
                onSuccess={(token) => setCaptchaToken(token)}
                onExpire={() => setCaptchaToken(null)}
                onError={() => setCaptchaToken(null)}
                options={{ theme: "dark", size: "flexible", action: "contact" }}
              />}

              <div className="relative mt-6 flex flex-wrap items-center justify-between gap-4">
                <p className="text-xs text-muted-foreground">
                  {databaseEnabled
                    ? "Your message will be sent directly to me. I’ll get back to you as soon as possible."
                    : "The contact form is temporarily unavailable. Please use the email address listed here."}
                </p>
                <button
                  type="submit"
                  disabled={!databaseEnabled || !captchaToken || sending}
                  className="group inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25 transition-all enabled:hover:-translate-y-0.5 enabled:hover:shadow-xl enabled:hover:shadow-primary/30 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {sending ? "Sending…" : "Send message"}
                  <Send className="h-4 w-4 transition-transform group-hover:translate-x-1 group-hover:-translate-y-0.5" />
                </button>
              </div>

              {error && <p role="alert" className="mt-4 text-sm text-red-600 dark:text-red-400">{error}</p>}
              <AnimatePresence>
                {sent && (
                  <motion.div
                    role="status"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 8 }}
                    className="relative mt-5 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-500"
                  >
                    ✅ Thank you for reaching out! Your message has been received successfully.
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
          </Reveal>
        </div>
      </div>
    </section>
  );
}

function InfoCard({
  icon,
  label,
  value,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href?: string;
}) {
  const content = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary/20 to-accent/20 text-primary">
        {icon}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">{label}</p>
        <p className="mt-0.5 text-sm font-medium break-words text-foreground">{value}</p>
      </div>
    </>
  );

  const className =
    "flex items-center gap-4 rounded-2xl border border-border bg-card/70 p-4 transition-all hover:border-primary/40 hover:shadow-lg hover:shadow-primary/10";

  return href ? (
    <a href={href} className={className}>
      {content}
    </a>
  ) : (
    <div className={className}>{content}</div>
  );
}
