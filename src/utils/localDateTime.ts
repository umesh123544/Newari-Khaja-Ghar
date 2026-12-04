import { useEffect, useState } from 'react';

export interface LocalDateTimeInfo {
  dateText: string;
  compactDateText: string;
  timeText: string;
  regionLabel: string;
}

export function getLocalDateTime(now: Date = new Date()): LocalDateTimeInfo {
  let dateText = '';
  let compactDateText = '';
  let timeText = '';
  let regionLabel = '';

  try {
    dateText = new Intl.DateTimeFormat(undefined, {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(now);

    compactDateText = new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(now);

    timeText = new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).format(now);

    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const tzShort =
      new Intl.DateTimeFormat(undefined, { timeZoneName: 'short' })
        .formatToParts(now)
        .find((p) => p.type === 'timeZoneName')?.value ?? '';
    const tzCity = tz.includes('/')
      ? tz.split('/').pop()!.replace(/_/g, ' ')
      : tz;

    if (tzCity && (!tzShort || tzShort.startsWith('GMT') || tzShort.startsWith('UTC'))) {
      regionLabel = tzCity;
    } else {
      regionLabel = tzShort || tzCity || 'Local';
    }
  } catch {
    dateText = now.toDateString();
    compactDateText = now.toLocaleDateString();
    timeText = now.toLocaleTimeString();
    regionLabel = 'Local';
  }

  return {
    dateText,
    compactDateText,
    timeText,
    regionLabel,
  };
}

export function useLocalDateTime(): LocalDateTimeInfo {
  const [info, setInfo] = useState<LocalDateTimeInfo>(() => getLocalDateTime());

  useEffect(() => {
    const update = () => setInfo(getLocalDateTime(new Date()));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return info;
}
