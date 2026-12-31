#!/usr/bin/env python3
"""[CREW-CUBED] Build the Home Crew in the Template Studio and capture its template (docs/crew-cubed/crew-home-plan.md).

A live write to our Rerun organization: run only on Jason's go. Dry run unless --apply.

It reuses the Core Crew builder of the biz-in-a-box repo (its API client, its retry rules and its Keychain read of the
organization key, which is never printed): pass that folder with --builder, default ~/Code/biz-in-a-box/core-crew.

The crew comes from a JSON file with each member's instructions already written (lib/home-crew.ts homeSoul), one file
per template, written by chief/home-crews.dump.test.ts (HOME_CREW_OUT=<folder>):

    {"name": "Home Crew", "crew": [{"name", "cube", "role", "description", "connectors", "soul", "routine"}]}
    {"name": "Home Crew · Travel", "summary": "...", "crew": [...]}

A template is named "Home Crew" or "Home Crew · ...": that name keeps it out of Work workspaces (lib/workspace-kind.ts). It is made
with reach "internal" (our own team only) and stays so until the service that splits templates by type is live and
Jason says to open it.

    python3 build_home_crew.py --crew /path/home-crew-built.json            # dry run
    python3 build_home_crew.py --crew /path/home-crew-built.json --apply
    python3 build_home_crew.py --crew ... --apply --recapture --resoul      # after the crew's words changed
"""
import argparse, json, os, sys

RULE = ("Work from what you can read: your files, the Brain, your apps. Tell the person only what needs them, in a few "
        "lines, with what you propose. If nothing does, end in one line. Never send, post, pay or delete anything "
        "without the person's yes.")
DAYS = {'monday': 1, 'tuesday': 2, 'wednesday': 3, 'thursday': 4, 'friday': 5, 'saturday': 6, 'sunday': 0}


def cron_of(routine):
    """A home runs every day of the week: daily is seven days, weekly is its day (Monday unless named)."""
    hour, minute = (int(part) for part in routine['time'].split(':'))
    if routine['cadence'] == 'daily':
        return '%d %d * * *' % (minute, hour)
    if routine['cadence'] == 'weekly':
        return '%d %d * * %d' % (minute, hour, DAYS[routine.get('day', 'monday')])
    return '%d %d 1 * *' % (minute, hour)


def capture_one(ic, bt, wid, source, before, a):
    """One of the Home Crew alone: its template is captured from the Home Crew's own Crew Member, so no second one is
    made. Build the Home Crew first."""
    name, member = source['name'], source['crew'][0]['name']
    crew = bt.crew_in(wid, bt.boxes(wid)[source['capturedFrom'].lower()])
    if member.lower() not in crew:
        print('%s is not in the studio %s yet.' % (member, source['capturedFrom']))
        return 4
    body = {'coworkerIds': [crew[member.lower()]['id']], 'workspaceId': int(wid)}
    result = {'template': before.get(name, {}).get('id'), 'action': 'recapture' if name in before else 'create', 'member': member}
    if a.apply and name in before:
        ic.call('POST', '/templates/%s/capture' % result['template'], body)
        ic.call('PATCH', '/templates/%s' % result['template'], {'description': source['summary']})
    elif a.apply:
        made = ic.call('POST', '/templates', dict(body, name=name, description=source['summary'], reach={'kind': 'internal'}))
        result['template'] = made.get('id') or made.get('template', {}).get('id')
    bt.out(dict(result, applied=a.apply))
    return 0


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--crew', required=True)
    p.add_argument('--builder', default=os.path.expanduser('~/Code/biz-in-a-box/core-crew'))
    p.add_argument('--apply', action='store_true')
    p.add_argument('--recapture', action='store_true')
    p.add_argument('--resoul', action='store_true')
    a = p.parse_args()
    a.routines = False  # the Core Crew's table of routines is not ours: ours are put below

    sys.path.insert(0, a.builder)
    import build_templates as bt
    ic = bt.ic
    if not bt.load_key():
        print('SETUP PROBLEM: no organization key in the Keychain item "%s".' % bt.KEYCHAIN_ITEM)
        return 5

    with open(a.crew) as f:
        source = json.load(f)
    name = source['name']
    line = {'name': name, 'kind': 'home', 'aliases': [name.lower()],
            'crew': [dict(member, built_from=member['role']) for member in source['crew']]}
    bt.template_name = lambda _line: name
    # A template beside the Home Crew says what it is in its own words (chief/home-templates.json).
    summary = source.get('summary')
    bt.template_desc = lambda l: summary or '%s, the crew a home starts with: %s.' % (name, ', '.join('%s (%s)' % (w['name'], w['role']) for w in l['crew']))

    studio = bt.find_studio()
    if not studio:
        print('No Template Studio.')
        return 5
    bad = bt.studio_usable(studio)
    if bad:
        print(bad)
        return 5
    wid = studio['id']
    library = {i['name']: i['id'] for i in bt.library().get('images', [])}
    pics = {member['name']: member['cube'] for member in source['crew']}  # the library names a picture by its cube
    missing = sorted(cube for cube in set(pics.values()) if cube not in library)
    if missing:
        print('Cubes not in the picture library: %s' % ', '.join(missing))
        return 5

    before = bt.templates()
    if source.get('capturedFrom'):
        return capture_one(ic, bt, wid, source, before, a)
    print('studio %s; template "%s" %s' % (wid, name, 'exists (%s, reach %s)' % (before[name]['id'], before[name].get('reach')) if name in before else 'not there yet'))
    saved = {}
    result = bt.build_line(wid, 'home-crew', line, library, pics, before, a, saved)
    if not a.apply or result.get('failed'):
        bt.out(dict(result, applied=a.apply))
        return 4 if result.get('failed') else 0

    bid = bt.boxes(wid)[name.lower()]
    crew = bt.crew_in(wid, bid)
    result['routines'] = {}
    for member in source['crew']:
        routine, cid = member['routine'], crew[member['name'].lower()]['id']
        want = {'name': routine['name'], 'cron': cron_of(routine), 'body': '%s %s' % (routine['job'], RULE), 'description': routine['job'][:300]}
        ans = ic.call('POST', '/workspaces/%s/tools/list_schedules' % wid, {'agentId': cid})
        if want['name'] in json.dumps(ans):
            result['routines'][member['name']] = 'already there'
            continue
        ic.call('POST', '/workspaces/%s/tools/upsert_schedule' % wid, dict(want, agentId=cid))
        result['routines'][member['name']] = 'created'
    # Its own skills, each a real one: what it does, when to use it and the steps (lib/home-crew.ts homeSkillFile).
    result['skills'] = {}
    for member in source['crew']:
        for skill in member.get('skills', []):
            ic.call('POST', '/workspaces/%s/tools/upsert_skill' % wid, dict(skill, agentId=crew[member['name'].lower()]['id']))
        result['skills'][member['name']] = len(member.get('skills', []))
    # A skill with files of its own (chief/skills/<name>: SKILL.md and what stands beside it) is put on the studio
    # Crew Member, so the template carries it. Nothing of it is run here: an install starts clean.
    result['toolSkills'] = {}
    for member in source['crew']:
        for skill in member.get('toolSkills', []):
            folder = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'skills', skill)
            with open(os.path.join(folder, 'SKILL.md')) as f:
                head, body = f.read().split('---\n', 2)[1:]
            described = [l.split(':', 1)[1].strip() for l in head.splitlines() if l.startswith('description:')][0]
            files = [{'path': n, 'content': open(os.path.join(folder, n)).read()} for n in sorted(os.listdir(folder)) if n.endswith('.mjs')]
            ic.call('POST', '/workspaces/%s/tools/upsert_skill' % wid, {'agentId': crew[member['name'].lower()]['id'], 'name': skill, 'description': described, 'body': body.lstrip(), 'files': files})
            result['toolSkills'][member['name']] = skill
    # The routines and the skills came after the first capture: capture again so the template carries them.
    made = [n for n, state in result['routines'].items() if state == 'created'] + list(result['toolSkills']) + [n for n, count in result['skills'].items() if count]
    if made:
        ids = [crew[member['name'].lower()]['id'] for member in source['crew']]
        ic.call('POST', '/templates/%s/capture' % result['template'], {'coworkerIds': ids, 'workspaceId': int(wid)})
        result['recaptured'] = True
    after = bt.templates().get(name, {})
    result['templateNow'] = {'id': after.get('id'), 'reach': after.get('reach'), 'coworkers': [c.get('name') for c in after.get('coworkers', [])]}
    bt.out(dict(result, applied=True))
    return 0


if __name__ == '__main__':
    sys.exit(main())
