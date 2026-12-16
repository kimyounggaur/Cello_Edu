import { Fragment } from 'react';
import { FIGURES } from './figures/registry';
import type { ChapterId as RulebookChapterId } from '../rulebook/chapters';
import type { ChapterId } from './chapters';
import { type Inline, parseInline } from './inline';
import { anchorId } from './search';
import type { Block } from './types';

/** 본문 속 링크를 눌렀을 때 하는 일 */
export interface ManualLinks {
  onChapter: (id: ChapterId) => void;
  onRulebook: (id: RulebookChapterId) => void;
}

function renderInline(parts: Inline[], links: ManualLinks) {
  return parts.map((part, index) => {
    switch (part.k) {
      case 'text':
        return <Fragment key={index}>{part.text}</Fragment>;
      case 'b':
        return <b key={index}>{part.text}</b>;
      case 'key':
        return (
          <kbd key={index} className="mn-kbd">
            {part.text}
          </kbd>
        );
      case 'ch':
        return (
          <button key={index} type="button" className="mn-link" onClick={() => links.onChapter(part.id as ChapterId)}>
            {part.text}
          </button>
        );
      case 'rb':
        return (
          <button
            key={index}
            type="button"
            className="mn-link"
            onClick={() => links.onRulebook(part.id as RulebookChapterId)}
          >
            {part.text}
          </button>
        );
    }
  });
}

export function Rich({ text, links }: { text: string; links: ManualLinks }) {
  return <>{renderInline(parseInline(text), links)}</>;
}

function BlockView({
  chapter,
  index,
  block,
  links,
}: {
  chapter: ChapterId;
  index: number;
  block: Block;
  links: ManualLinks;
}) {
  const id = anchorId(chapter, index);
  switch (block.t) {
    case 'sec':
      return <h4 id={id}>{block.title}</h4>;
    case 'p':
      return (
        <p id={id}>
          <Rich text={block.text} links={links} />
        </p>
      );
    case 'ul':
      return (
        <ul id={id}>
          {block.items.map((item) => (
            <li key={item}>
              <Rich text={item} links={links} />
            </li>
          ))}
        </ul>
      );
    case 'ol':
      return (
        <ol id={id}>
          {block.items.map((item) => (
            <li key={item}>
              <Rich text={item} links={links} />
            </li>
          ))}
        </ol>
      );
    case 'callouts':
      return (
        <ol id={id} className="rb-callouts">
          {block.items.map((item) => (
            <li key={item}>
              <Rich text={item} links={links} />
            </li>
          ))}
        </ol>
      );
    case 'fig': {
      const { alt, caption, Art } = FIGURES[block.id];
      return (
        <figure id={id} className="rb-figure">
          <div className="rb-art" role="img" aria-label={alt}>
            <Art />
          </div>
          <figcaption>
            <Rich text={caption} links={links} />
          </figcaption>
        </figure>
      );
    }
    case 'note':
      return (
        <aside id={id} className={`rb-note mn-note-${block.kind ?? 'tip'}`}>
          <h5>{block.title}</h5>
          {block.text && (
            <p>
              <Rich text={block.text} links={links} />
            </p>
          )}
          {block.items && (
            <ul>
              {block.items.map((item) => (
                <li key={item}>
                  <Rich text={item} links={links} />
                </li>
              ))}
            </ul>
          )}
        </aside>
      );
    case 'table':
      return (
        <div id={id} className="mn-table-wrap" role="region" aria-label={block.caption} tabIndex={0}>
          <table className="mn-table">
            <caption>{block.caption}</caption>
            <thead>
              <tr>
                {block.head.map((cell) => (
                  <th key={cell} scope="col">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row.join('|')}>
                  {row.map((cell, column) =>
                    column === 0 ? (
                      <th key={cell} scope="row">
                        <Rich text={cell} links={links} />
                      </th>
                    ) : (
                      <td key={cell}>
                        <Rich text={cell} links={links} />
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case 'qa':
      return (
        <dl id={id} className="mn-qa">
          {block.items.map((item) => (
            <Fragment key={item.q}>
              <dt>{item.q}</dt>
              <dd>
                <Rich text={item.a} links={links} />
              </dd>
            </Fragment>
          ))}
        </dl>
      );
  }
}

export function Blocks({ chapter, blocks, links }: { chapter: ChapterId; blocks: Block[]; links: ManualLinks }) {
  return (
    <>
      {blocks.map((block, index) => (
        <BlockView key={index} chapter={chapter} index={index} block={block} links={links} />
      ))}
    </>
  );
}
