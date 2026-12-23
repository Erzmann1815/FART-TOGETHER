import * as Colyseus from 'colyseus.js';
import { ClientMessage, ServerMessage, VoiceSignalPayload } from 'fart-raft-shared/types';
import { useGameStore } from '../stores/gameStore';

const ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' },
    {
      urls: 'turn:openrelay.metered.ca:80',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
    {
      urls: 'turn:openrelay.metered.ca:443',
      username: 'openrelayproject',
      credential: 'openrelayproject',
    },
  ],
};

class VoiceManager {
  private room: Colyseus.Room<any> | null = null;
  private localStream: MediaStream | null = null;
  private peers: Map<string, RTCPeerConnection> = new Map();
  private pendingCandidates: Map<string, RTCIceCandidateInit[]> = new Map();
  private audioElements: Map<string, HTMLAudioElement> = new Map();
  private isJoined: boolean = false;
  private isMuted: boolean = false;

  public bindRoom(room: Colyseus.Room<any>): void {
    this.room = room;

    room.onMessage(ServerMessage.VOICE_PEERS, async (data: { peers: string[] }) => {
      if (!this.isJoined || !data?.peers) return;
      for (const peerId of data.peers) {
        await this.createPeerConnection(peerId, true);
      }
      this.syncCount();
    });

    room.onMessage(
      ServerMessage.VOICE_SIGNAL,
      async (data: { fromId: string; signal: VoiceSignalPayload['signal'] }) => {
        if (!this.isJoined || !data?.fromId || !data?.signal) return;
        try {
          await this.handleSignal(data.fromId, data.signal);
        } catch (err) {
          console.warn('[Voice] Signal error:', err);
        }
      }
    );

    room.onMessage(ServerMessage.VOICE_LEFT, (data: { peerId: string }) => {
      if (data?.peerId) {
        this.closePeer(data.peerId);
        this.syncCount();
      }
    });
  }

  public async joinVoice(): Promise<void> {
    const store = useGameStore.getState();
    if (this.isJoined) return;
    if (!this.room) {
      store.setVoiceState({ voiceError: 'Not connected to a room.' });
      return;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      store.setVoiceState({
        voiceError: 'Microphone requires HTTPS or localhost.',
      });
      return;
    }

    try {
      store.setVoiceState({ voiceError: null });
      this.localStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });

      this.isJoined = true;
      this.isMuted = false;
      this.room.send(ClientMessage.VOICE_JOIN, {});
      store.setVoiceState({
        isInVoice: true,
        isMicMuted: false,
        voicePeersCount: 1,
        voiceError: null,
      });
    } catch (err: any) {
      const msg =
        err?.name === 'NotAllowedError'
          ? 'Microphone permission denied.'
          : 'Could not access microphone.';
      store.setVoiceState({ voiceError: msg });
    }
  }

  public toggleMute(): void {
    if (!this.localStream || !this.isJoined) return;
    this.isMuted = !this.isMuted;
    this.localStream.getAudioTracks().forEach((track) => {
      track.enabled = !this.isMuted;
    });
    useGameStore.getState().setVoiceState({ isMicMuted: this.isMuted });
  }

  public leaveVoice(): void {
    if (this.room && this.isJoined) {
      try {
        this.room.send(ClientMessage.VOICE_LEAVE, {});
      } catch {
        // ignore if room already closed
      }
    }

    this.isJoined = false;
    this.isMuted = false;

    this.peers.forEach((_, id) => this.closePeer(id));
    this.peers.clear();
    this.pendingCandidates.clear();

    if (this.localStream) {
      this.localStream.getTracks().forEach((t) => t.stop());
      this.localStream = null;
    }

    useGameStore.getState().setVoiceState({
      isInVoice: false,
      isMicMuted: false,
      voicePeersCount: 0,
      voiceError: null,
    });
  }

  public cleanupRoom(): void {
    this.leaveVoice();
    this.room = null;
  }

  private async createPeerConnection(
    peerId: string,
    isInitiator: boolean
  ): Promise<RTCPeerConnection> {
    const existing = this.peers.get(peerId);
    if (existing) return existing;

    const pc = new RTCPeerConnection(ICE_CONFIG);
    this.peers.set(peerId, pc);

    if (this.localStream) {
      this.localStream.getTracks().forEach((track) => {
        pc.addTrack(track, this.localStream!);
      });
    }

    pc.onicecandidate = (event) => {
      if (event.candidate && this.room) {
        this.room.send(ClientMessage.VOICE_SIGNAL, {
          targetId: peerId,
          signal: {
            type: 'candidate',
            candidate: event.candidate.toJSON(),
          },
        });
      }
    };

    pc.ontrack = (event) => {
      const stream = event.streams[0] || new MediaStream([event.track]);
      let audio = this.audioElements.get(peerId);
      if (!audio) {
        audio = document.createElement('audio');
        audio.autoplay = true;
        audio.volume = 1.0;
        (audio as any).playsInline = true;
        audio.style.display = 'none';
        document.body.appendChild(audio);
        this.audioElements.set(peerId, audio);
      }
      audio.srcObject = stream;
      audio.play().catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        this.closePeer(peerId);
        this.syncCount();
      } else {
        this.syncCount();
      }
    };

    if (isInitiator) {
      const offer = await pc.createOffer({ offerToReceiveAudio: true });
      await pc.setLocalDescription(offer);
      this.room?.send(ClientMessage.VOICE_SIGNAL, {
        targetId: peerId,
        signal: {
          type: 'offer',
          sdp: offer.sdp,
        },
      });
    }

    return pc;
  }

  private async handleSignal(
    fromId: string,
    signal: VoiceSignalPayload['signal']
  ): Promise<void> {
    const pc = await this.createPeerConnection(fromId, false);

    if (signal.type === 'offer' && signal.sdp) {
      if (pc.signalingState !== 'stable') {
        await pc.setLocalDescription({ type: 'rollback' });
      }
      await pc.setRemoteDescription(
        new RTCSessionDescription({ type: 'offer', sdp: signal.sdp })
      );
      await this.flushPendingCandidates(fromId, pc);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.room?.send(ClientMessage.VOICE_SIGNAL, {
        targetId: fromId,
        signal: {
          type: 'answer',
          sdp: answer.sdp,
        },
      });
    } else if (signal.type === 'answer' && signal.sdp) {
      if (pc.signalingState === 'have-local-offer') {
        await pc.setRemoteDescription(
          new RTCSessionDescription({ type: 'answer', sdp: signal.sdp })
        );
        await this.flushPendingCandidates(fromId, pc);
      }
    } else if (signal.type === 'candidate' && signal.candidate) {
      if (pc.remoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(signal.candidate));
      } else {
        const queue = this.pendingCandidates.get(fromId) || [];
        queue.push(signal.candidate);
        this.pendingCandidates.set(fromId, queue);
      }
    }

    this.syncCount();
  }

  private async flushPendingCandidates(
    peerId: string,
    pc: RTCPeerConnection
  ): Promise<void> {
    const queue = this.pendingCandidates.get(peerId);
    if (!queue || queue.length === 0) return;
    this.pendingCandidates.delete(peerId);
    for (const c of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {
        // ignore invalid candidate
      }
    }
  }

  private closePeer(peerId: string): void {
    const pc = this.peers.get(peerId);
    if (pc) {
      pc.close();
      this.peers.delete(peerId);
    }
    this.pendingCandidates.delete(peerId);
    const audio = this.audioElements.get(peerId);
    if (audio) {
      audio.srcObject = null;
      audio.remove();
      this.audioElements.delete(peerId);
    }
  }

  private syncCount(): void {
    useGameStore.getState().setVoiceState({
      voicePeersCount: this.isJoined ? 1 + this.peers.size : 0,
    });
  }
}

export const voiceManager = new VoiceManager();
