import { describe, expect, it, vi } from 'vitest';
import { prepareVideos } from './videoBlocks';

describe('lesson videos (RND-007)', () => {
  it('gives each video controls, inline playback and metadata preload', () => {
    const root = document.createElement('div');
    root.append(document.createElement('video'));

    prepareVideos(root);

    const video = root.querySelector('video')!;
    expect(video.controls).toBe(true);
    expect(video).toHaveAttribute('preload', 'metadata');
    expect(video).toHaveAttribute('playsinline');
  });

  it('says which file failed, once, as text', () => {
    const root = document.createElement('div');
    const video = document.createElement('video');
    const source = document.createElement('source');
    source.setAttribute('src', '<b>scene</b>.mp4');
    video.append(source);
    root.append(video);

    prepareVideos(root);
    prepareVideos(root);
    source.dispatchEvent(new Event('error'));
    video.dispatchEvent(new Event('error'));

    const notes = root.querySelectorAll('[role="status"]');
    expect(notes).toHaveLength(1);
    expect(notes[0].textContent).toContain('<b>scene</b>.mp4');
    expect(root.querySelector('b')).toBeNull();
  });

  it('starts loading the file even when the author set preload="none", so a missing file is reported', () => {
    // v4.9.22 called video.load() on every video; with preload="none" the browser would otherwise never try.
    const load = vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
    const root = document.createElement('div');
    const video = document.createElement('video');
    video.setAttribute('preload', 'none');
    video.setAttribute('src', 'scene.mp4');
    root.append(video);

    prepareVideos(root);
    prepareVideos(root);

    expect(load).toHaveBeenCalledTimes(1);
    load.mockRestore();
  });
});
