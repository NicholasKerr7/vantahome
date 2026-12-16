import React, { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';

const FILM = require('../../../assets/brand/entrance/open.mp4');
const NO_FULLSCREEN = { enable: false } as const;

/** Mount a silent, single-use decoder only during a verified entrance. */
export default function EntranceFilm({ onFinish }: { onFinish: () => void }) {
  const [visible, setVisible] = useState(false);
  const player = useVideoPlayer(FILM, video => {
    video.muted = true;
    video.volume = 0;
    video.loop = false;
    video.audioMixingMode = 'mixWithOthers';
    video.allowsExternalPlayback = false;
    video.staysActiveInBackground = false;
    video.showNowPlayingNotification = false;
    video.keepScreenOnWhilePlaying = false;
  });

  useEffect(() => {
    const ended = player.addListener('playToEnd', onFinish);
    const status = player.addListener('statusChange', event => {
      if (event.status === 'error') onFinish();
    });
    if (player.status === 'error') onFinish();
    else player.play();
    return () => {
      ended.remove();
      status.remove();
    };
  }, [player, onFinish]);

  return <VideoView
    testID="entrance-film"
    player={player}
    style={[StyleSheet.absoluteFill, !visible && styles.hidden]}
    contentFit="cover"
    surfaceType="textureView"
    nativeControls={false}
    playsInline
    useExoShutter={false}
    fullscreenOptions={NO_FULLSCREEN}
    allowsVideoFrameAnalysis={false}
    allowsPictureInPicture={false}
    startsPictureInPictureAutomatically={false}
    onFirstFrameRender={() => setVisible(true)}
  />;
}

const styles = StyleSheet.create({ hidden: { opacity: 0 } });
