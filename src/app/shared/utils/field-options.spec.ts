import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';
import { FormField } from '../models/field';
import { ApiDataService } from '../services/api-data-service';
import { API_FETCH } from '../services/api-runtime-service';
import { ApisService } from '../services/apis-service';
import { fieldOptions, optionsFromResponse } from './field-options';

describe('optionsFromResponse', () => {
  const people = {
    data: [
      { id: 1, name: 'Ada' },
      { id: 2, name: 'Bob' },
    ],
  };

  it('should show one path and store another', () => {
    expect(optionsFromResponse(people, 'data', 'name', 'id')).toEqual([
      { label: 'Ada', value: '1' },
      { label: 'Bob', value: '2' },
    ]);
  });

  it('should use the value as the label when there is no label', () => {
    expect(optionsFromResponse(people, 'data', 'nope', 'id')[0]).toEqual({
      label: '1',
      value: '1',
    });
  });

  it('should accept a list of plain values', () => {
    expect(optionsFromResponse(['a', 'b'], '', '', '')).toEqual([
      { label: 'a', value: 'a' },
      { label: 'b', value: 'b' },
    ]);
  });

  it('should read the response itself when the list path is empty', () => {
    expect(optionsFromResponse([{ id: 'x' }], '', 'id', 'id')).toEqual([
      { label: 'x', value: 'x' },
    ]);
  });

  it('should read nested paths', () => {
    expect(
      optionsFromResponse([{ a: { b: 'deep' } }], '', 'a.b', 'a.b'),
    ).toEqual([{ label: 'deep', value: 'deep' }]);
  });

  it('should leave out items with no value', () => {
    expect(
      optionsFromResponse([{ id: 1 }, {}, { id: '' }], '', 'id', 'id'),
    ).toHaveLength(1);
  });

  it.each([null, undefined, 5, 'text', {}, { data: 'no list' }])(
    'should give nothing for %j',
    body => {
      expect(optionsFromResponse(body, 'data', 'a', 'b')).toEqual([]);
    },
  );
});

describe('fieldOptions', () => {
  let fetchStub: ReturnType<typeof vi.fn>;
  let endpointId: string;

  beforeEach(() => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => undefined,
    });
    fetchStub = vi.fn(
      async () =>
        new Response(
          JSON.stringify([
            { accountId: 'a1', ownerName: 'Ada' },
            { accountId: 'a2', ownerName: 'Bob' },
          ]),
          {
            status: 200,
            statusText: 'OK',
          },
        ),
    );
    TestBed.configureTestingModule({
      providers: [{ provide: API_FETCH, useValue: fetchStub }],
    });
    endpointId = TestBed.inject(ApisService).addApi({
      name: 'Accounts',
      url: 'https://x.test/a',
      useMock: false,
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  const run = <T>(
    f: FormField,
    fn: (api: ReturnType<typeof fieldOptions>) => T,
  ): T => TestBed.runInInjectionContext(() => fn(fieldOptions(signal(f))));
  const base: FormField = {
    id: 'f',
    type: 'select',
    label: 'Account',
    required: false,
  };

  async function settle() {
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
    TestBed.tick();
  }

  it('should use the field’s own list when it has no endpoint', () => {
    const own = [{ label: 'One', value: 'one' }];

    run({ ...base, options: own }, o => {
      expect(o.options()).toEqual(own);
      expect(o.status()).toBe('static');
    });
    expect(fetchStub).not.toHaveBeenCalled();
  });

  it('should load options from the endpoint, showing one path and storing another', async () => {
    await run(
      {
        ...base,
        optionsEndpointId: endpointId,
        optionLabelPath: 'ownerName',
        optionValuePath: 'accountId',
      },
      async o => {
        await settle();
        expect(o.status()).toBe('ready');
        expect(o.options()).toEqual([
          { label: 'Ada', value: 'a1' },
          { label: 'Bob', value: 'a2' },
        ]);
      },
    );
  });

  it('should say loading until the answer arrives', () => {
    fetchStub.mockImplementation(() => new Promise(() => undefined));

    run({ ...base, optionsEndpointId: endpointId }, o => {
      TestBed.tick();
      expect(o.status()).toBe('loading');
      expect(o.options()).toEqual([]);
    });
  });

  it('should say error, with the reason, when the request fails', async () => {
    fetchStub.mockImplementation(
      async () =>
        new Response('{"message":"Down for maintenance"}', { status: 503 }),
    );

    await run({ ...base, optionsEndpointId: endpointId }, async o => {
      await settle();
      expect(o.status()).toBe('error');
      expect(o.error()).toBe('Down for maintenance');
    });
  });

  it('should share one request with other users of the endpoint', async () => {
    await run({ ...base, optionsEndpointId: endpointId }, async () => {
      await run({ ...base, optionsEndpointId: endpointId }, async () => {
        await settle();
      });
    });

    expect(fetchStub).toHaveBeenCalledOnce();
  });

  it('should load again after the data was cleared', async () => {
    await run({ ...base, optionsEndpointId: endpointId }, async () => {
      await settle();
      TestBed.inject(ApiDataService).clear();
      await settle();
    });

    expect(fetchStub).toHaveBeenCalledTimes(2);
  });
});
