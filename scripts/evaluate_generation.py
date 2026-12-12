"""Run the 36-case acceptance matrix, offline by default.

.venv/bin/python -m scripts.evaluate_generation --output /tmp/wonderlab-dry.jsonl

Only --live uses WONDERLAB_BASE_URL, WONDERLAB_MODEL and WONDERLAB_API_KEY.
It sends the fixed fixtures once per case with the app's JSON mode and provider
defaults. Review course content manually against each row's source and rubric.
"""
import argparse
import asyncio
import hashlib
import io
import json
import os
import textwrap
from itertools import product
from pathlib import Path
from time import perf_counter

from fastapi import HTTPException, UploadFile
from pydantic import ValidationError
from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

from backend import ai
from backend.main import parse_pdf
from backend.models import GeneratedCourse, GenerateRequest, Settings

# Keep source material constant across output languages and repetitions.
SAMPLES = {
    'quantitative': (
        'Comparing fixed and compounding point rewards',
        'Two clubs start with 100 points. Each year club A earns 10% of its original points. '
        'Club B earns 10% of its points at the start of that year. All rewards are kept. '
        'Both earn 10 in year one. In year two A earns 10 and B earns 11.',
    ),
    'procedural': (
        'Designing a registration workflow with early returns',
        'A workshop first checks whether a registration form is complete. If incomplete, '
        'return an error and stop. Otherwise check eligibility. If ineligible, return a '
        'rejection and stop. Only then save the registration and send confirmation.',
    ),
    'narrative': (
        'Distinguishing evidence from speculation in short historical accounts',
        'A library notice says the reading room closed on Monday and reopened on Tuesday. '
        'A visitor wrote that painters were seen nearby on Monday. Neither source states '
        'why the room was closed. Their observations do not establish a cause.',
    ),
}
RUBRIC = ('factual_errors', 'source_grounding', 'answer_leak', 'plausible_misconceptions',
          'goal_coverage', 'transfer_quality', 'standalone_reviews', 'creation_quality',
          'content_pass', 'notes')


async def pdf_source(material):
    writer = PdfWriter()
    page = writer.add_blank_page(width=612, height=792)
    font = DictionaryObject({NameObject('/Type'): NameObject('/Font'),
                             NameObject('/Subtype'): NameObject('/Type1'),
                             NameObject('/BaseFont'): NameObject('/Helvetica')})
    page[NameObject('/Resources')] = DictionaryObject({
        NameObject('/Font'): DictionaryObject({NameObject('/F1'): writer._add_object(font)})})
    stream = DecodedStreamObject()
    lines = [f'<{line.encode("ascii").hex()}> Tj T*' for line in textwrap.wrap(material, 70)]
    stream.set_data(('BT /F1 12 Tf 16 TL 36 750 Td ' + ' '.join(lines) + ' ET').encode())
    page[NameObject('/Contents')] = writer._add_object(stream)
    buffer = io.BytesIO()
    writer.write(buffer)
    buffer.seek(0)
    parsed = await parse_pdf(UploadFile(buffer, filename='lesson.pdf'))
    if ' '.join(parsed['text'].split()) != material:
        raise ValueError('PDF extraction changed fixture text')
    return parsed['text']


async def evaluate(output, settings=None):
    config = settings or Settings(base_url='http://localhost', model='offline', api_key='unused')
    version = hashlib.sha256(Path(ai.__file__).read_bytes() +
                             json.dumps(GeneratedCourse.model_json_schema()).encode()).hexdigest()
    count = passed = elapsed = 0
    for category, (topic, material) in SAMPLES.items():
        sources = {'text': material, 'pdf': await pdf_source(material), 'topic': topic}
        for kind, language, repeat in product(sources, ('zh', 'en'), (1, 2)):
            request = GenerateRequest(source=sources[kind], source_name=topic, source_kind=kind,
                                      language=language, settings=config)
            row = dict(category=category, repeat=repeat, mode='live' if settings else 'dry',
                       generation_sha256=version, model=config.model, json_mode=config.json_mode,
                       request=request.model_dump(exclude={'settings'}), structure_pass=None,
                       manual_review=dict.fromkeys(RUBRIC))
            if settings:
                start = perf_counter()
                try:
                    course = await ai.create_course(request)
                except HTTPException as error:
                    # Never persist raw provider errors or submitted credentials.
                    row.update(structure_pass=False, status=error.status_code)
                    if isinstance(error.__context__, ValidationError):
                        row['validation_error'] = ai.course_validation_details(error.__context__, language)
                else:
                    row.update(structure_pass=True, status=200, course=course.model_dump())
                    passed += 1
                row['elapsed_ms'] = round((perf_counter() - start) * 1000)
                elapsed += row['elapsed_ms']
            count += 1
            print(json.dumps(row, ensure_ascii=False), file=output, flush=True)
    return dict(cases=count, attempted=count if settings else 0, passed_structure=passed,
                first_pass_rate=passed / count if settings else None,
                failure_rate=(count - passed) / count if settings else None,
                mean_ms=elapsed / count if settings else None, pending_content_review=passed)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', required=True, type=Path, help='New JSONL file for review')
    parser.add_argument('--live', action='store_true', help='Send 36 model requests, which may incur charges')
    args = parser.parse_args()
    settings = None
    if args.live:
        try:
            settings = Settings(base_url=os.environ['WONDERLAB_BASE_URL'],
                                model=os.environ['WONDERLAB_MODEL'], api_key=os.environ['WONDERLAB_API_KEY'])
        except (KeyError, ValidationError):
            parser.error('Set valid WONDERLAB_BASE_URL, WONDERLAB_MODEL and WONDERLAB_API_KEY')
    with args.output.open('x', encoding='utf-8') as output:
        summary = asyncio.run(evaluate(output, settings))
    print(json.dumps(summary))


if __name__ == '__main__':
    main()
