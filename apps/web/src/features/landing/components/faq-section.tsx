import { Reveal } from "../../../components/shared/reveal.js";
import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { Accordion, AccordionItem } from "../../../components/ui/accordion.js";
import { FAQ_ITEMS } from "../data/faq.js";
import { useAnalytics } from "../hooks/use-analytics.js";

export function FAQSection() {
  const { track } = useAnalytics();

  const handleAccordionChange = (openIds: string[]) => {
    const lastOpened = openIds[openIds.length - 1];
    if (lastOpened) {
      const item = FAQ_ITEMS.find((f) => f.id === lastOpened);
      if (item) {
        track({ type: "faq_expanded", question: item.question });
      }
    }
  };

  return (
    <section id="faq" className="border-b border-[#E4E4DF] bg-[#FAF9F6] py-14 sm:py-20 lg:py-24">
      <SectionContainer>
        {/* Section Heading */}
        <SectionHeading
          eyebrow="Common Questions"
          title="Frequently asked questions."
          description="Straightforward answers about using Girvii in your day-to-day shop operations."
        />

        {/* FAQ Accordion List */}
        <Reveal>
          <div className="mx-auto max-w-3xl">
            <Accordion
              allowMultiple={false}
              defaultOpen={["what-is-girvii"]}
              onValueChange={handleAccordionChange}
            >
              {FAQ_ITEMS.map((item) => (
                <AccordionItem key={item.id} id={item.id} title={item.question}>
                  <p>{item.answer}</p>
                </AccordionItem>
              ))}
            </Accordion>

            {/* Support micro-copy */}
            <div className="mt-8 text-center text-xs text-[#696D68]">
              Have a specific question about your shop's workflow? Contact us at{" "}
              <a
                href="mailto:support@girvii.com"
                className="font-semibold text-[#52765F] hover:underline"
              >
                support@girvii.com
              </a>
            </div>
          </div>
        </Reveal>
      </SectionContainer>
    </section>
  );
}
