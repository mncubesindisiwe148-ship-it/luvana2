import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export type Gender = 'MAN' | 'WOMAN' | 'NONBINARY';
export type Interest = 'MEN' | 'WOMEN' | 'EVERYONE';

export interface Me {
  id: string;
  email: string;
  firstName: string | null;
  birthDate: string | null;
  gender: Gender | null;
  interestedIn: Interest | null;
  city: string | null;
  bio: string | null;
  promptQuestion: string | null;
  promptAnswer: string | null;
  hasVoice: boolean;
  voiceDurationSeconds: number | null;
  heightCm: number | null;
  skinTone: string | null;
  intention: string | null;
  interests: string[];
  hasPhoto: boolean;
  photoSlots: number[];
  verified: boolean;
  profileComplete: boolean;
  photoFlagged: boolean;
}

export interface AuthResponse {
  token: string;
  me: Me;
}

export interface ProfileInput {
  firstName: string;
  birthDate: string;
  gender: Gender;
  interestedIn: Interest;
  city: string;
  bio: string;
  promptQuestion: string;
  promptAnswer: string;
}

export interface TraitsInput {
  heightCm: number;
  skinTone: string;
  intention: string;
  interests: string[];
}

export interface Card {
  id: string;
  firstName: string;
  age: number;
  distanceKm: number | null;
  bio: string;
  promptQuestion: string;
  promptAnswer: string;
  voiceDurationSeconds: number | null;
  photoSlots: number[];
  verified: boolean;
  heightCm: number | null;
  skinTone: string | null;
  intention: string | null;
  interests: string[];
}

export interface SwipeResult {
  matched: boolean;
  userId: string;
  firstName: string;
}

export interface MatchItem {
  id: string;
  firstName: string;
  age: number;
  distanceKm: number | null;
  unread: number;
  verified: boolean;
}

export interface SurpriseResult {
  /** MATCHED when somebody was found, NONE when nobody is available right now. */
  state: 'MATCHED' | 'NONE';
  partner: Card | null;
  optedIn: boolean;
  remaining: number;
}

export interface Notifications {
  likes: number;
  matches: number;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  body: string;
  createdAt: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  register(body: { email: string; password: string; firstName: string }) {
    return this.http.post<{ email: string; devCode: string | null }>('/api/auth/register', body);
  }

  verify(email: string, code: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/verify', { email, code });
  }

  resend(email: string) {
    return this.http.post<{ message: string; devCode: string | null }>('/api/auth/resend', { email });
  }

  forgotPassword(email: string) {
    return this.http.post<{ message: string; devCode: string | null }>('/api/auth/forgot', { email });
  }

  resetPassword(email: string, code: string, newPassword: string) {
    return this.http.post<{ message: string }>('/api/auth/reset', { email, code, newPassword });
  }

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password });
  }

  me(): Observable<Me> {
    return this.http.get<Me>('/api/me');
  }

  saveProfile(p: ProfileInput): Observable<Me> {
    return this.http.put<Me>('/api/me/profile', p);
  }

  saveTraits(t: TraitsInput): Observable<Me> {
    return this.http.put<Me>('/api/me/traits', t);
  }

  uploadVoice(blob: Blob, durationSeconds: number): Observable<Me> {
    const form = new FormData();
    form.append('file', blob, 'voice-note');
    form.append('durationSeconds', String(durationSeconds));
    return this.http.post<Me>('/api/me/voice', form);
  }

  uploadPhoto(blob: Blob, slot = 0): Observable<Me> {
    const form = new FormData();
    form.append('file', blob, 'photo.jpg');
    return this.http.post<Me>(`/api/me/photo?slot=${slot}`, form);
  }

  deletePhoto(slot: number): Observable<Me> {
    return this.http.post<Me>(`/api/me/photo/${slot}/delete`, {});
  }

  /** Sends a live selfie; the server compares it with the main photo and sets the verified badge. */
  verifyFace(blob: Blob): Observable<Me> {
    const form = new FormData();
    form.append('file', blob, 'selfie.jpg');
    return this.http.post<Me>('/api/me/verify', form);
  }

  /** A non-zero version adds ?v= so the browser fetches the new picture instead of its cached copy. */
  /** `matched` only changes the address, so the browser fetches a fresh (sharp) copy once you have matched. */
  photo(userId: string, version = 0, slot?: number, matched = false): Observable<Blob> {
    const params: string[] = [];
    if (matched) {
      params.push('m=1');
    }
    if (slot !== undefined && slot !== null) {
      params.push(`slot=${slot}`);
    }
    if (version) {
      params.push(`v=${version}`);
    }
    const q = params.length ? `?${params.join('&')}` : '';
    return this.http.get(`/api/photo/${userId}${q}`, { responseType: 'blob' });
  }

  deleteAccount(password: string) {
    return this.http.post<void>('/api/me/delete', { password });
  }

  reverseGeocode(lat: number, lon: number) {
    return this.http.get<{ city: string }>('/api/location/reverse', {
      params: { lat: String(lat), lon: String(lon) },
    });
  }

  surpriseStatus(): Observable<SurpriseResult> {
    return this.http.get<SurpriseResult>('/api/surprise/status');
  }

  surpriseOptIn(on: boolean): Observable<SurpriseResult> {
    return this.http.put<SurpriseResult>('/api/surprise/opt-in', { on });
  }

  surpriseJoin(): Observable<SurpriseResult> {
    return this.http.post<SurpriseResult>('/api/surprise/join', {});
  }

  reportMatch(userId: string, reason: string): Observable<void> {
    return this.http.post<void>(`/api/matches/${userId}/report`, { reason });
  }

  likes(): Observable<Card[]> {
    return this.http.get<Card[]>('/api/likes');
  }

  notifications(): Observable<Notifications> {
    return this.http.get<Notifications>('/api/notifications');
  }

  markSeen(tab: 'likes' | 'matches') {
    return this.http.post<void>(`/api/seen/${tab}`, {});
  }

  voice(userId: string, version = 0): Observable<Blob> {
    const q = version ? `?v=${version}` : '';
    return this.http.get(`/api/voice/${userId}${q}`, { responseType: 'blob' });
  }

  discover(): Observable<Card[]> {
    return this.http.get<Card[]>('/api/discover');
  }

  matchProfile(userId: string): Observable<Card> {
    return this.http.get<Card>(`/api/matches/${userId}/profile`);
  }

  removeMatch(userId: string) {
    return this.http.post<void>(`/api/matches/${userId}/remove`, {});
  }

  swipe(userId: string, liked: boolean): Observable<SwipeResult> {
    return this.http.post<SwipeResult>(`/api/swipes/${userId}`, { liked });
  }

  matches(): Observable<MatchItem[]> {
    return this.http.get<MatchItem[]>('/api/matches');
  }

  messages(userId: string): Observable<ChatMessage[]> {
    return this.http.get<ChatMessage[]>(`/api/chats/${userId}/messages`);
  }

  sendMessage(userId: string, body: string): Observable<ChatMessage> {
    return this.http.post<ChatMessage>(`/api/chats/${userId}/messages`, { body });
  }
}
