import React, { useEffect, useRef, useState } from 'react';
import { Asset } from 'expo-asset';
import './entrance-film.css';

const film = Asset.fromModule(require('../../../assets/brand/entrance/open.mp4')).uri;

/** Keep the closed poster in place until the browser actually presents video. */
export default function EntranceFilm({ onFinish }: { onFinish: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = video.current;
    if (!element) return;
    let current = true;
    void element.play().catch(() => { if (current) onFinish(); });
    return () => { current = false; element.pause(); };
  }, [onFinish]);

  return <video
    ref={video}
    data-testid="entrance-film"
    className={visible ? 'entrance-film entrance-film--visible' : 'entrance-film'}
    aria-hidden="true"
    muted playsInline disablePictureInPicture
    src={film}
    onPlaying={() => setVisible(true)}
    onError={onFinish}
    onEnded={onFinish}
  />;
}
