import { db } from '../db.js';
import type { CallInfo, CallWithTranscript, TranscriptEntry, TranscriptEvent } from '../../shared/types.js';

type CallRow = {
  id: string;
  room_name: string;
  caller: string;
  status: CallInfo['status'];
  started_at: string;
  answered_at: string | null;
  ended_at: string | null;
  livekit_token: string | null;
  livekit_url: string | null;
};

type TranscriptRow = {
  id: number;
  call_id: string;
  speaker: TranscriptEntry['speaker'];
  text: string;
  timestamp: string;
  is_final: number;
};

function mapCall(row: CallRow): CallInfo {
  return {
    id: row.id,
    roomName: row.room_name,
    caller: row.caller,
    status: row.status,
    startedAt: row.started_at,
    answeredAt: row.answered_at,
    endedAt: row.ended_at,
    livekitToken: row.livekit_token,
    livekitUrl: row.livekit_url,
  };
}

function mapTranscript(row: TranscriptRow): TranscriptEntry {
  return {
    id: row.id,
    callId: row.call_id,
    speaker: row.speaker,
    text: row.text,
    timestamp: row.timestamp,
    isFinal: row.is_final === 1,
  };
}

class CallStore {
  private readonly insertCall = db.prepare(`
    INSERT INTO calls (id, room_name, caller, status, started_at, answered_at, ended_at, livekit_token, livekit_url)
    VALUES (@id, @roomName, @caller, @status, @startedAt, @answeredAt, @endedAt, @livekitToken, @livekitUrl)
    ON CONFLICT(id) DO UPDATE SET
      room_name = excluded.room_name,
      caller = excluded.caller,
      status = excluded.status,
      started_at = excluded.started_at,
      answered_at = excluded.answered_at,
      ended_at = excluded.ended_at,
      livekit_token = excluded.livekit_token,
      livekit_url = excluded.livekit_url
  `);

  private readonly getCallStmt = db.prepare('SELECT * FROM calls WHERE id = ?');
  private readonly getActiveCallsStmt = db.prepare(
    "SELECT * FROM calls WHERE status IN ('ringing', 'answered') ORDER BY started_at DESC",
  );
  private readonly getHistoryStmt = db.prepare(
    'SELECT * FROM calls WHERE status = ? ORDER BY COALESCE(ended_at, started_at) DESC LIMIT ?',
  );
  private readonly updateCallerStmt = db.prepare('UPDATE calls SET caller = ? WHERE id = ?');
  private readonly updateTokenStmt = db.prepare(
    'UPDATE calls SET livekit_token = ?, livekit_url = ? WHERE id = ?',
  );
  private readonly markAnsweredStmt = db.prepare(
    "UPDATE calls SET status = 'answered', answered_at = ? WHERE id = ?",
  );
  private readonly markEndedStmt = db.prepare(
    "UPDATE calls SET status = 'ended', ended_at = ? WHERE id = ?",
  );
  private readonly insertTranscriptStmt = db.prepare(
    'INSERT INTO transcripts (call_id, speaker, text, timestamp, is_final) VALUES (?, ?, ?, ?, ?)',
  );
  private readonly getTranscriptsStmt = db.prepare(
    'SELECT * FROM transcripts WHERE call_id = ? ORDER BY timestamp ASC, id ASC',
  );

  createCall(call: CallInfo): CallInfo {
    this.insertCall.run(call);
    return this.getCall(call.id) ?? call;
  }

  getCall(callId: string): CallInfo | null {
    const row = this.getCallStmt.get(callId) as CallRow | undefined;
    return row ? mapCall(row) : null;
  }

  getActiveCalls(): CallInfo[] {
    return (this.getActiveCallsStmt.all() as CallRow[]).map(mapCall);
  }

  getHistory(limit = 50): CallInfo[] {
    return (this.getHistoryStmt.all('ended', limit) as CallRow[]).map(mapCall);
  }

  getCallWithTranscript(callId: string): CallWithTranscript | null {
    const call = this.getCall(callId);
    if (!call) {
      return null;
    }

    return {
      ...call,
      transcript: this.getTranscripts(callId),
    };
  }

  updateCaller(callId: string, caller: string): CallInfo | null {
    this.updateCallerStmt.run(caller, callId);
    return this.getCall(callId);
  }

  setLiveKitAccess(callId: string, livekitToken: string, livekitUrl: string): CallInfo | null {
    this.updateTokenStmt.run(livekitToken, livekitUrl, callId);
    return this.getCall(callId);
  }

  markAnswered(callId: string): CallInfo | null {
    this.markAnsweredStmt.run(new Date().toISOString(), callId);
    return this.getCall(callId);
  }

  markEnded(callId: string): CallInfo | null {
    this.markEndedStmt.run(new Date().toISOString(), callId);
    return this.getCall(callId);
  }

  addTranscript(event: TranscriptEvent): TranscriptEntry {
    const result = this.insertTranscriptStmt.run(
      event.callId,
      event.speaker,
      event.text,
      event.timestamp,
      event.isFinal ? 1 : 0,
    );

    const transcript = this.getTranscripts(event.callId).find((entry) => entry.id === Number(result.lastInsertRowid));
    if (!transcript) {
      throw new Error(`Failed to persist transcript for call ${event.callId}`);
    }

    return transcript;
  }

  getTranscripts(callId: string): TranscriptEntry[] {
    return (this.getTranscriptsStmt.all(callId) as TranscriptRow[]).map(mapTranscript);
  }
}

export const callStore = new CallStore();