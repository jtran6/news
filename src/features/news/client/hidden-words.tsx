import { useState, type FormEvent } from 'react';
import { useAction, useQuery } from '../../../framework/client/hooks.ts';
import { news } from '../feature.ts';

export function HiddenWords() {
  const [draft, setDraft] = useState('');
  const hiddenWords = useQuery(news.api.hiddenWords, {});
  const hideWord = useAction(news.api.hideWord);
  const showWord = useAction(news.api.showWord);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = await hideWord.run({ word: draft });
    if (result.ok) setDraft('');
  };

  return (
    <>
      <form onSubmit={(event) => void handleSubmit(event)}>
        <div className="field">
          <label htmlFor="news-hide">Hide stories with</label>
          <input id="news-hide" type="text" value={draft} onChange={(event) => setDraft(event.target.value)} />
        </div>
        <button type="submit">Hide word</button>
      </form>
      {hideWord.error && <p role="alert">{hideWord.error}</p>}
      {showWord.error && <p role="alert">{showWord.error}</p>}
      {hiddenWords.status === 'error' && <p role="alert">{hiddenWords.message}</p>}
      {hiddenWords.status === 'ready' && hiddenWords.data.words.length > 0 && (
        <ul aria-label="Hidden words">
          {hiddenWords.data.words.map((word) => (
            <li key={word}>
              <span>{word}</span>
              <button
                type="button"
                onClick={() => {
                  void showWord.run({ word });
                }}
              >
                Stop hiding {word}
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
