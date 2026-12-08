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
  hasPhoto: boolean;
  photoSlots: number[];
  verified: boolean;
  premium: boolean;
  premiumUntil: string | null;
  /** Free likes left today; null means unlimited (Premium). */
  likesLeftToday: number | null;
  profileComplete: boolean;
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

export interface Card {
  id: string;
  firstName: string;
  age: number;
  city: string;
  bio: string;
  promptQuestion: string;
  promptAnswer: string;
  voiceDurationSeconds: number | null;
  photoSlots: number[];
  verified: boolean;
}

export interface SwipeResult {
  matched: boolean;
  userId: string;
  firstName: string;
  likesLeft: number | null;
}

export interface CheckoutInfo {
  action: string;
  fields: Record<string, string>;
}

export interface MatchItem {
  id: string;
  firstName: string;
  age: number;
  city: string;
  unread: number;
  verified: boolean;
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

  login(email: string, password: string): Observable<AuthResponse> {
    return this.http.post<AuthResponse>('/api/auth/login', { email, password });
  }

  me(): Observable<Me> {
    return this.http.get<Me>('/api/me');
  }

  saveProfile(p: ProfileInput): Observable<Me> {
    return this.http.put<Me>('/api/me/profile', p);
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
  photo(userId: string, version = 0, slot?: number): Observable<Blob> {
    const params: string[] = [];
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

  premiumCheckout(): Observable<CheckoutInfo> {
    return this.http.post<CheckoutInfo>('/api/premium/checkout', {});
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
