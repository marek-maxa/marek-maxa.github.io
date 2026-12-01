/*
 * Renders the project overview (pages/projects.html) and a single project
 * note (pages/project.html?p=<slug>). Metadata comes from
 * scripts/projects-data.js; the text of each note is a Markdown file at
 * /content/projects/<slug>.md (see content/template.md).
 */
(() => {
    const projects = Array.isArray(window.PROJECTS) ? window.PROJECTS : [];

    const escapeHtml = (value) =>
        String(value ?? "")
            .replaceAll("&", "&amp;")
            .replaceAll("<", "&lt;")
            .replaceAll(">", "&gt;")
            .replaceAll('"', "&quot;");

    // Code spans and inline maths are cut out first, so emphasis and link
    // syntax inside them is left alone.
    const renderInline = (text) =>
        String(text ?? "")
            .split(/(`[^`]+`|\$[^$\n]+\$)/)
            .map((part, index) => {
                if (index % 2 === 1) {
                    const inner = escapeHtml(part.slice(1, -1));
                    return part.startsWith("`") ? `<code>${inner}</code>` : `<span class="math-inline">\\(${inner}\\)</span>`;
                }

                return escapeHtml(part)
                    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
                    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
                    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
            })
            .join("");

    const CALLOUT = /^>\s*\[!([A-Z]+)\](?:\s+(.*))?$/i;
    const HEADING = /^(#{2,6})\s+(.+)$/;
    const FIGURE = /^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]+)")?\)$/;
    const LISTS = [
        [/^[-*+]\s+/, "ul"],
        [/^\d+\.\s+/, "ol"]
    ];

    const startsBlock = (line) =>
        CALLOUT.test(line) ||
        HEADING.test(line) ||
        FIGURE.test(line.trim()) ||
        LISTS.some(([pattern]) => pattern.test(line)) ||
        line.startsWith("```") ||
        line.trim() === "$$";

    const renderMarkdown = (markdown) => {
        const lines = String(markdown ?? "").replace(/\r\n/g, "\n").split("\n");
        const html = [];
        let index = 0;

        // Consumes consecutive lines for as long as `test` holds.
        const take = (test) => {
            const taken = [];
            while (index < lines.length && test(lines[index])) {
                taken.push(lines[index]);
                index += 1;
            }
            return taken;
        };

        while (index < lines.length) {
            const line = lines[index];
            const trimmed = line.trim();

            if (!trimmed) {
                index += 1;
                continue;
            }

            const callout = line.match(CALLOUT);
            if (callout) {
                index += 1;
                const type = callout[1].toLowerCase();
                const title = callout[2]?.trim() || type[0].toUpperCase() + type.slice(1);
                const body = take((next) => next.startsWith(">") && !CALLOUT.test(next)).map((next) => next.replace(/^>\s?/, ""));
                html.push(
                    `<aside class="callout callout-${type}"><p class="callout-title">${escapeHtml(title)}</p>${renderMarkdown(body.join("\n"))}</aside>`
                );
                continue;
            }

            const heading = line.match(HEADING);
            if (heading) {
                const level = heading[1].length;
                html.push(`<h${level}>${renderInline(heading[2].trim())}</h${level}>`);
                index += 1;
                continue;
            }

            if (line.startsWith("```")) {
                const language = line.slice(3).trim();
                index += 1;
                const code = take((next) => !next.startsWith("```")).join("\n");
                index += 1;
                html.push(
                    `<pre class="code-block"${language ? ` data-language="${escapeHtml(language)}"` : ""}><code>${escapeHtml(code)}</code></pre>`
                );
                continue;
            }

            if (trimmed === "$$") {
                index += 1;
                const equation = take((next) => next.trim() !== "$$").join("\n").trim();
                index += 1;
                html.push(`<div class="equation-block">\\[${escapeHtml(equation)}\\]</div>`);
                continue;
            }

            const figure = trimmed.match(FIGURE);
            if (figure) {
                const [, alt, src, caption] = figure;
                html.push(
                    `<figure class="article-figure"><img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}">${
                        caption ? `<figcaption>${escapeHtml(caption)}</figcaption>` : ""
                    }</figure>`
                );
                index += 1;
                continue;
            }

            const list = LISTS.find(([pattern]) => pattern.test(line));
            if (list) {
                const [pattern, tag] = list;
                const items = take((next) => pattern.test(next)).map((item) => `<li>${renderInline(item.replace(pattern, "").trim())}</li>`);
                html.push(`<${tag} class="article-list">${items.join("")}</${tag}>`);
                continue;
            }

            index += 1;
            const rest = take((next) => next.trim() && !startsBlock(next)).map((next) => next.trim());
            html.push(`<p>${renderInline([trimmed, ...rest].join(" "))}</p>`);
        }

        return html.join("");
    };

    const renderProjectList = (container) => {
        container.innerHTML = projects
            .map(
                (project) => `
                    <li>
                        <div class="toc-row">
                            <a href="/pages/project.html?p=${encodeURIComponent(project.slug)}">${escapeHtml(project.title || project.slug)}</a>
                            <span class="toc-dots" aria-hidden="true"></span>
                            <span>${escapeHtml(project.updated)}</span>
                        </div>
                        ${project.summary ? `<p class="toc-summary">${escapeHtml(project.summary)}</p>` : ""}
                    </li>
                `
            )
            .join("");
    };

    const renderProjectDetail = async (container, slug) => {
        const position = projects.findIndex((item) => item.slug === slug);
        const project = projects[position];

        if (!project) {
            container.innerHTML = `
                <h1 class="title">Project not found</h1>
                <p class="lead">The requested project does not exist in <code>scripts/projects-data.js</code>.</p>
                <p><a href="/pages/projects.html">Back to projects</a></p>
            `;
            return;
        }

        // The folio continues the static pages: home is 1, the overview is 2.
        document.title = `${project.title || project.slug} | Marek Maxa`;

        const folio = document.querySelector("[data-project-folio]");
        if (folio) {
            folio.textContent = String(position + 3);
        }

        const meta = [
            project.updated && `<li>${escapeHtml(project.updated)}</li>`,
            project.link_url &&
                project.link_label &&
                `<li><a href="${escapeHtml(project.link_url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(project.link_label)}</a></li>`
        ].filter(Boolean);

        container.innerHTML = `
            <article>
                <a class="back" href="/pages/projects.html">&larr; Projects</a>
                <h1 class="title">${escapeHtml(project.title || project.slug)}</h1>
                ${meta.length ? `<ul class="article-header-meta">${meta.join("")}</ul>` : ""}
                <div class="project-content" aria-busy="true"></div>
            </article>
        `;

        const content = container.querySelector(".project-content");

        try {
            const response = await fetch(`/content/projects/${encodeURIComponent(slug)}.md`);
            if (!response.ok) {
                throw new Error(`Failed to load the note for ${slug}: ${response.status}`);
            }
            content.innerHTML = renderMarkdown(await response.text());
        } catch (error) {
            console.error(error);
            content.innerHTML = '<p class="lead">The text of this note could not be loaded.</p>';
        }

        content.removeAttribute("aria-busy");
        window.MathJax?.typesetPromise?.([content]).catch((error) => console.error(error));
    };

    const listNode = document.querySelector("[data-project-list]");
    if (listNode) {
        renderProjectList(listNode);
    }

    const detailNode = document.querySelector("[data-project]");
    if (detailNode) {
        renderProjectDetail(detailNode, new URLSearchParams(window.location.search).get("p"));
    }
})();
