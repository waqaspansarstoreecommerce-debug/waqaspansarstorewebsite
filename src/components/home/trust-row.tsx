const trustItems = [
  "Natural Product Selection",
  "Quality-Focused Products",
  "Convenient Online Shopping",
  "Customer Support",
];

export function HomeTrustRow() {
  return (
    <section className="mt-5 grid grid-cols-2 overflow-hidden rounded-xl border border-sage-light bg-white md:grid-cols-4" aria-label="Shopping benefits">
      {trustItems.map((item, index) => (
        <div key={item} className={`flex min-h-20 items-center justify-center px-3 text-center ${index % 2 === 0 ? "border-r border-sage-light" : ""} ${index < 2 ? "border-b border-sage-light md:border-b-0" : ""} ${index > 0 ? "md:border-l md:border-sage-light" : ""}`}>
          <p className="text-sm font-semibold text-forest">{item}</p>
        </div>
      ))}
    </section>
  );
}
