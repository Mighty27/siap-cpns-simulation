import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLiveDrawerTranslatePx,
  evaluateRightSidebarSwipe,
  isMobileOrTabletViewport,
} from './gestureLogic';

test('isMobileOrTabletViewport matches < 1024px viewports only', () => {
  assert.equal(isMobileOrTabletViewport(390), true);
  assert.equal(isMobileOrTabletViewport(768), true);
  assert.equal(isMobileOrTabletViewport(1023), true);
  assert.equal(isMobileOrTabletViewport(1024), false);
  assert.equal(isMobileOrTabletViewport(1440), false);
});

test('evaluateRightSidebarSwipe opens on right-to-left swipe on mobile & tablet home/references', () => {
  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: false,
      viewportWidth: 390,
      deltaX: -80,
      deltaY: 12,
      activeScreen: 'home',
    }),
    'open'
  );

  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: false,
      viewportWidth: 820,
      deltaX: -90,
      deltaY: -10,
      activeScreen: 'references',
    }),
    'open'
  );

  // Desktop viewport ignores swipe
  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: false,
      viewportWidth: 1440,
      deltaX: -120,
      deltaY: 0,
      activeScreen: 'home',
    }),
    'none'
  );

  // Vertical scrolling should not trigger drawer
  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: false,
      viewportWidth: 390,
      deltaX: -65,
      deltaY: 110,
      activeScreen: 'home',
    }),
    'none'
  );

  // Active quiz/auth screens ignore swipe-to-open
  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: false,
      viewportWidth: 390,
      deltaX: -100,
      deltaY: 5,
      activeScreen: 'quiz',
    }),
    'none'
  );

  // Input control swipe ignored
  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: false,
      viewportWidth: 390,
      deltaX: -100,
      deltaY: 5,
      activeScreen: 'home',
      startedInInteractiveControl: true,
    }),
    'none'
  );

  // Blocked when burger menu overlay is open
  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: false,
      viewportWidth: 390,
      deltaX: -100,
      deltaY: 5,
      activeScreen: 'home',
      isBlockedByOverlay: true,
    }),
    'none'
  );
});

test('evaluateRightSidebarSwipe closes open drawer on left-to-right swipe', () => {
  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: true,
      viewportWidth: 768,
      deltaX: 95,
      deltaY: 10,
      activeScreen: 'home',
    }),
    'close'
  );

  assert.equal(
    evaluateRightSidebarSwipe({
      isOpen: true,
      viewportWidth: 390,
      deltaX: -80,
      deltaY: 0,
      activeScreen: 'home',
    }),
    'none'
  );
});

test('computeLiveDrawerTranslatePx clamps live drag offsets cleanly', () => {
  assert.equal(
    computeLiveDrawerTranslatePx({ isOpen: false, drawerWidth: 380, dragDeltaX: 0 }),
    380
  );
  assert.equal(
    computeLiveDrawerTranslatePx({ isOpen: false, drawerWidth: 380, dragDeltaX: -150 }),
    230
  );
  assert.equal(
    computeLiveDrawerTranslatePx({ isOpen: false, drawerWidth: 380, dragDeltaX: -500 }),
    0
  );
  assert.equal(
    computeLiveDrawerTranslatePx({ isOpen: true, drawerWidth: 380, dragDeltaX: 120 }),
    120
  );
  assert.equal(
    computeLiveDrawerTranslatePx({ isOpen: true, drawerWidth: 380, dragDeltaX: -50 }),
    0
  );
});
