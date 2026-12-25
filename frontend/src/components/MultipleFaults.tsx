import { translateList } from '../i18n/translate';
import { FAULT } from '../plain';

/** The diagnosis names one fault; this names every part the model scored as degraded at the same time. */
export function MultipleFaults({ parts }: { parts?: string[] }) {
  if (!parts || parts.length < 2) return null;
  return <div className="sub"><b>Beberapa bagian terdeteksi bermasalah bersamaan.</b> <span translate="no">{translateList(parts.map((part) => FAULT[part]?.problem ?? part), '; ')}.</span></div>;
}
