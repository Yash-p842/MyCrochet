import { Link, useParams } from "react-router-dom";
import { PAGES } from "../content";

export default function InfoPage() {
  const { slug = "" } = useParams();
  const page = PAGES[slug];
  if (!page)
    return (
      <p>
        Page not found. <Link to="/">Back to shop</Link>
      </p>
    );
  return (
    <article className="prose">
      <h1>{page.title}</h1>
      {page.sections.map((s, i) => (
        <section key={i}>
          {s.heading && <h3>{s.heading}</h3>}
          {s.body.map((p, j) => (
            <p key={j}>{p}</p>
          ))}
        </section>
      ))}
    </article>
  );
}
