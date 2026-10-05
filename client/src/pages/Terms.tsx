import { FileText, Scale, ShieldAlert } from "lucide-react";
import { PublicPageLayout, PublicSection } from "@/components/PublicPageLayout";

const sections = [
  {
    title: "1. Agreement to these terms",
    body: [
      "These Terms of Service govern your access to and use of Glow, including the Glow website, AI Sentinel features, and related services (collectively, the “Service”). By creating an account or using the Service, you agree to these terms and to the Privacy & Security information available on Glow.",
      "If you use the Service on behalf of an organization, you confirm that you have authority to accept these terms for that organization.",
    ],
  },
  {
    title: "2. Accounts and eligibility",
    body: [
      "You must provide accurate account information and keep your sign-in credentials secure. You are responsible for activity that occurs through your account. Notify us promptly if you believe your account has been accessed without authorization.",
      "You may not create an account or use the Service where doing so would violate applicable law or a binding obligation you have to another party.",
    ],
  },
  {
    title: "3. Using Glow responsibly",
    body: [
      "You may use Glow for lawful personal or business purposes. You may not use the Service to violate laws, infringe intellectual-property or privacy rights, distribute malware, bypass access controls, conduct fraud, generate or facilitate harmful activity, or interfere with the Service or other users.",
      "You may not reverse engineer, scrape at scale, resell unauthorized access to, or use automated means to access the Service except through features we explicitly provide.",
    ],
  },
  {
    title: "4. AI-generated information",
    body: [
      "Glow uses AI systems to generate responses. Outputs can be incomplete, inaccurate, or unsuitable for your circumstances. You are responsible for reviewing outputs before relying on them or sharing them with others.",
      "Glow is not a substitute for professional legal, medical, financial, mental-health, safety, or other regulated advice. Do not use the Service as the sole basis for decisions that could cause material harm to you or others.",
    ],
  },
  {
    title: "5. Your content and feedback",
    body: [
      "You retain ownership of the content you submit to Glow. You grant us the limited rights needed to host, process, and display that content solely to operate and improve the Service for you, consistent with our Privacy & Security practices.",
      "If you send product feedback, you allow us to use it without restriction or compensation. This does not give us ownership of your conversations or confidential business information.",
    ],
  },
  {
    title: "6. Plans, billing, and cancellation",
    body: [
      "Some features require a paid plan. Prices, included features, and billing intervals are presented before you complete a purchase. Paid subscriptions renew automatically unless you cancel before the end of the current billing period.",
      "You can manage or cancel an active subscription through your account settings. Unless required by law, payments already made are non-refundable for the period in which access was provided.",
    ],
  },
  {
    title: "7. Availability and changes",
    body: [
      "We work to keep Glow available and reliable, but we do not guarantee uninterrupted or error-free operation. We may modify, suspend, or discontinue features when reasonably necessary for security, maintenance, legal compliance, or product improvement.",
      "If a material change to these terms affects your use of the Service, we will provide notice through the Service or another reasonable method before the change takes effect, unless immediate action is needed for security or legal reasons.",
    ],
  },
  {
    title: "8. Suspension and termination",
    body: [
      "You may stop using Glow at any time. We may suspend or terminate access when we reasonably believe there is a violation of these terms, a security risk, fraud, or a legal requirement to do so. Where practical, we will explain the reason and provide an opportunity to address the issue.",
      "Sections that by their nature should survive termination—including intellectual property, disclaimers, limitations of liability, and dispute-related provisions—will continue to apply.",
    ],
  },
  {
    title: "9. Disclaimers and limits of liability",
    body: [
      "The Service is provided “as is” and “as available” to the extent permitted by law. We disclaim warranties not expressly stated in these terms, including implied warranties of merchantability, fitness for a particular purpose, and non-infringement.",
      "To the maximum extent permitted by law, Glow Labs will not be liable for indirect, incidental, special, consequential, exemplary, or punitive damages, or for lost profits, data, goodwill, or business opportunity arising from your use of the Service.",
    ],
  },
  {
    title: "10. Contact and governing law",
    body: [
      "Questions about these terms can be sent through the Glow support chat or the privacy contact published on the Privacy & Security page. If any provision is found unenforceable, the remaining provisions will remain in effect. These terms are governed by the laws applicable where Glow Labs is organized, except where consumer-protection law requires otherwise.",
    ],
  },
];

export default function Terms() {
  return (
    <PublicPageLayout
      eyebrow="Terms of Service"
      title={<>Clear terms for a <span className="bg-gradient-to-r from-cyan-300 to-violet-400 bg-clip-text text-transparent">thoughtful AI space.</span></>}
      description="These terms explain the rules for using Glow, your responsibilities, and how we handle the service. Last updated October 4, 2026."
    >
      <div className="mb-6 grid gap-5 md:grid-cols-3">
        <div className="rounded-2xl border border-cyan-400/20 bg-cyan-400/[0.06] p-5"><FileText className="h-5 w-5 text-cyan-300" /><p className="mt-3 text-sm font-semibold text-white">Read together with Privacy & Security</p><p className="mt-2 text-xs leading-5 text-slate-400">The two documents explain both the rules of the service and how account data is handled.</p></div>
        <div className="rounded-2xl border border-violet-400/20 bg-violet-400/[0.06] p-5"><Scale className="h-5 w-5 text-violet-300" /><p className="mt-3 text-sm font-semibold text-white">Plain-language first</p><p className="mt-2 text-xs leading-5 text-slate-400">We aim to make this page understandable. Legal rights and obligations still apply as written.</p></div>
        <div className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] p-5"><ShieldAlert className="h-5 w-5 text-amber-300" /><p className="mt-3 text-sm font-semibold text-white">AI requires human judgment</p><p className="mt-2 text-xs leading-5 text-slate-400">Review outputs carefully and seek qualified help for high-stakes decisions.</p></div>
      </div>

      <div className="space-y-5">
        {sections.map((section) => (
          <PublicSection key={section.title} title={section.title}>
            {section.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </PublicSection>
        ))}
      </div>

      <p className="mt-7 text-center text-xs leading-5 text-slate-500">This public draft should be reviewed by qualified legal counsel before any jurisdiction-specific commercial launch.</p>
    </PublicPageLayout>
  );
}
