#!/usr/bin/env python3
"""로컬 서버: 사이트를 띄우고 POST /ask 를 Claude Code CLI(claude -p)로 넘긴다 ('더 물어보기').

사용: python3 src/scripts/serve.py [포트=8000]  →  http://localhost:8000
GitHub Pages 에는 /ask 가 없으므로 버튼이 숨겨진다.
"""
import http.server, json, pathlib, subprocess, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
SYSTEM = ('너는 정보처리기사 필기(1과목 소프트웨어 설계, 2과목 소프트웨어 개발, 3과목 데이터베이스 구축, 4과목 프로그래밍 언어 활용, 5과목 정보시스템 구축 관리) 과외 선생님이다. '
          '학생이 문제와 정답·해설을 보고 질문한다. 한국어로, 시험에 필요한 만큼만 짧고 정확하게 답하라. '
          '보기 번호(①②③④)를 짚어 설명하고, 확실하지 않으면 그렇다고 말하라.')
CMD = ['claude', '-p', '--tools', '', '--strict-mcp-config', '--no-session-persistence',
       '--setting-sources', '', '--system-prompt', SYSTEM]
ORIGINS = {f'http://localhost:{PORT}', f'http://127.0.0.1:{PORT}'}


class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(ROOT), **k)

    def reply(self, code, body):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        if self.path == '/ask':
            return self.reply(200, {'ok': True})
        super().do_GET()

    def do_POST(self):
        # 다른 사이트가 내 컴퓨터의 claude 를 부르지 못하게 같은 출처만 허용
        if self.path != '/ask' or self.headers.get('Origin') not in ORIGINS:
            return self.reply(403, {'error': 'forbidden'})
        try:
            n = int(self.headers.get('Content-Length', 0))
            if not 0 < n <= 100_000:  # 음수·과대 길이는 거부 (read(-1)로 멈추는 것 방지)
                return self.reply(413 if n > 0 else 400, {'error': 'bad length'})
            prompt = str(json.loads(self.rfile.read(n))['prompt'])
            r = subprocess.run(CMD, input=prompt, capture_output=True, text=True, timeout=300, cwd='/tmp')
        except subprocess.TimeoutExpired:
            return self.reply(504, {'error': '응답 시간 초과'})
        except FileNotFoundError:
            return self.reply(500, {'error': 'claude CLI를 찾을 수 없습니다'})
        except (ValueError, KeyError, TypeError):
            return self.reply(400, {'error': 'bad request'})
        if r.returncode:
            return self.reply(500, {'error': (r.stderr or r.stdout).strip()[-500:] or 'claude 실행 실패'})
        self.reply(200, {'answer': r.stdout.strip()})


if __name__ == '__main__':
    print(f'http://localhost:{PORT}')
    http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
