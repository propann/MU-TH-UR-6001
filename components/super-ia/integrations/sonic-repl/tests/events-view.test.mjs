import test from 'node:test';
import assert from 'node:assert/strict';
import {eventNote} from '../src/events-view.js';
test('conversion des notes réelles',()=>{assert.equal(eventNote({note:'c4'}),60);assert.equal(eventNote({note:'eb4'}),63);assert.equal(eventNote({note:72}),72);assert.equal(eventNote({s:'bd'}),null);assert.equal(eventNote({note:'?'}),null);});
