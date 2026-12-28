export const MAX_CUE = 48;
export class CueParser {
    constructor() {
        this.mode = 'text';
        this.body = '';
        this.out = [];
        this.text = '';
        this.last = ' ';
        this.skipSpace = false;
    }
    push(chunk) {
        for (let i = 0; i < chunk.length; i++)
            this.read(chunk[i]);
        return this.take();
    }
    end() {
        const mode = this.mode;
        this.mode = 'text';
        if (mode === 'slash')
            this.emit('\\');
        else if (mode === 'slashOpen')
            this.emit('\\[');
        else if (mode === 'open1')
            this.emit('[');
        else if (mode === 'open2')
            this.emit('[[' + this.body);
        else if (mode !== 'text')
            this.mark({ type: 'broken', body: this.body.trim(), why: 'unfinished cue' });
        this.body = '';
        const tokens = this.take();
        this.last = ' ';
        this.skipSpace = false;
        return tokens;
    }
    read(c) {
        switch (this.mode) {
            case 'text':
                if (c === '\\')
                    this.mode = 'slash';
                else if (c === '[')
                    this.mode = 'open1';
                else
                    this.emit(c);
                return;
            case 'slash':
                if (c === '[')
                    this.mode = 'slashOpen';
                else
                    this.back('\\', c);
                return;
            case 'slashOpen':
                if (c === '[') {
                    this.mode = 'text';
                    this.emit('[[');
                }
                else
                    this.back('\\[', c);
                return;
            case 'open1':
                if (c === '[') {
                    this.mode = 'open2';
                    this.body = '';
                }
                else
                    this.back('[', c);
                return;
            case 'open2':
                if (c === ' ' && this.body.length < MAX_CUE)
                    this.body += c;
                else if (c === '[')
                    this.emit('[');
                else if (/[A-Za-z@]/.test(c)) {
                    this.body += c;
                    this.mode = 'body';
                }
                else
                    this.back('[[' + this.body, c);
                return;
            case 'body':
                if (c === ']')
                    this.mode = 'close';
                else if (c === '[' || c === '\n')
                    this.broken(c);
                else if (this.body.length >= MAX_CUE) {
                    this.mode = 'text';
                    this.mark({ type: 'broken', body: this.body.slice(0, 16), why: 'cue too long' });
                    this.emit(this.body);
                    this.read(c);
                }
                else
                    this.body += c;
                return;
            case 'close':
                if (c === ']') {
                    this.mode = 'text';
                    this.mark({ type: 'cue', body: this.body.trim() });
                }
                else
                    this.broken(c);
        }
    }
    back(text, c) {
        this.mode = 'text';
        this.emit(text);
        this.read(c);
    }
    broken(c) {
        this.mode = 'text';
        this.mark({ type: 'broken', body: this.body.trim(), why: 'unfinished cue' });
        this.read(c);
    }
    emit(s) {
        for (const c of s) {
            if (this.skipSpace && (c === ' ' || c === '\t'))
                continue;
            this.skipSpace = false;
            this.text += c;
            this.last = c;
        }
    }
    flushText() {
        if (this.text)
            this.out.push({ type: 'text', text: this.text });
        this.text = '';
    }
    mark(token) {
        this.flushText();
        this.out.push(token);
        this.skipSpace = /\s/.test(this.last);
    }
    take() {
        this.flushText();
        const out = this.out;
        this.out = [];
        return out;
    }
}
