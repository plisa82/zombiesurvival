// nipplejs-master/packages/nipplejs/src/constants.ts
var MODES = {
  /** The joystick disappears on release. */
  dynamic: "dynamic",
  /** The joystick stays in place after first touch, and disappears if the subsequent touch is too far. */
  semi: "semi",
  /** The joystick stays at its initial position. */
  static: "static"
};
var IS_TOUCH = typeof window !== "undefined" && "ontouchstart" in window;
var IS_POINTER = typeof window !== "undefined" && !!window.PointerEvent;
var EVENTS_TO_BIND = {
  touch: {
    start: "touchstart",
    move: "touchmove",
    end: "touchend, touchcancel",
    pressure: "webkitmouseforcechanged"
  },
  mouse: {
    start: "mousedown",
    move: "mousemove",
    end: "mouseup, mouseleave",
    pressure: "webkitmouseforcechanged"
  },
  pointer: {
    start: "pointerdown",
    move: "pointermove",
    end: "pointerup, pointercancel, pointerleave",
    pressure: "webkitmouseforcechanged"
  }
};
var primaryBind;
var secondaryBind;
if (IS_POINTER) {
  primaryBind = EVENTS_TO_BIND.pointer;
} else if (IS_TOUCH) {
  primaryBind = EVENTS_TO_BIND.touch;
  secondaryBind = EVENTS_TO_BIND.mouse;
} else {
  primaryBind = EVENTS_TO_BIND.mouse;
}
var PRIMARY_BIND = primaryBind;
var SECONDARY_BIND = secondaryBind;
var ANGLE_45 = Math.PI / 4;
var ANGLE_90 = Math.PI / 2;

// nipplejs-master/packages/nipplejs/src/utils.ts
var distance = (p1, p2) => {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
};
var angle = (p1, p2) => {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return degrees(Math.atan2(dy, dx));
};
var findCoord = (p, d, a) => {
  const aInRad = radians(a);
  return {
    x: p.x - d * Math.cos(aInRad),
    y: p.y - d * Math.sin(aInRad)
  };
};
var radians = (a) => {
  return a * (Math.PI / 180);
};
var degrees = (a) => {
  return a * (180 / Math.PI);
};
var timers = /* @__PURE__ */ new Map();
var throttle = (cb) => {
  if (timers.has(cb)) {
    clearTimeout(timers.get(cb));
  }
  timers.set(cb, setTimeout(cb, 100));
};
var bindEvt = (el, arg, handler) => {
  const types = arg.split(/[ ,]+/g);
  for (let i = 0; i < types.length; i += 1) {
    el.addEventListener(types[i], handler, false);
  }
};
var unbindEvt = (el, arg, handler) => {
  const types = arg.split(/[ ,]+/g);
  for (let i = 0; i < types.length; i += 1) {
    el.removeEventListener(types[i], handler);
  }
};
var getPressureFromEvt = (evt) => {
  return "force" in evt ? evt.force : "pressure" in evt ? evt.pressure : "webkitForce" in evt ? evt.webkitForce / 3 : "buttons" in evt ? evt.buttons !== 0 ? 1 : 0 : 0;
};
var processEvent = (evt, processedEvt) => {
  const identifier = "identifier" in processedEvt ? processedEvt.identifier : "pointerId" in processedEvt ? processedEvt.pointerId : (
    // Using 1 as identifier, because pointerId starts at 1.
    // Using 0 would detach our pressure detection on Safari,
    // as the webkitForce events are triggered as MouseEvent, with no identifier.
    // So if we have a "start" event with a pointerId of 1, we need a "pressure" event
    // with an identifier of 1 too, so we can track the correct joystick.
    1
  );
  return {
    identifier,
    isTouch: "touches" in evt || "changedTouches" in evt,
    position: {
      x: processedEvt.pageX,
      y: processedEvt.pageY
    },
    pressure: getPressureFromEvt(processedEvt),
    type: evt.type,
    initial: evt,
    raw: processedEvt
  };
};
var processEvents = (evt) => {
  const type = evt.type.toLowerCase();
  if (type.includes("move")) {
    evt.preventDefault();
  }
  const domEvents = [];
  if ("changedTouches" in evt) {
    for (const touch of Array.from(evt.changedTouches)) {
      if (touch) {
        domEvents.push(touch);
      }
    }
  } else {
    domEvents.push(evt);
  }
  return domEvents.map((domEvt) => {
    return processEvent(evt, domEvt);
  });
};
var getScroll = () => ({
  x: window.scrollX,
  y: window.scrollY
});
var applyPosition = (el, pos) => {
  const { left, top, right, bottom, x, y } = pos;
  if (top || right || bottom || left) {
    extend(el.style, { top, right, bottom, left });
  } else if (isNumber(x) || isNumber(y)) {
    extend(el.style, {
      left: isNumber(x) ? `${x}px` : void 0,
      top: isNumber(y) ? `${y}px` : void 0
    });
  }
};
var configStylePropertyObject = (prop, value = "") => ({
  [prop]: value
});
var extend = (objA, objB) => {
  for (const i in objB) {
    if (Object.hasOwn(objB, i)) {
      objA[i] = objB[i];
    }
  }
  return objA;
};
var clamp = (pos, joystickPos, size) => ({
  //                          left-clamping          right-clamping
  x: Math.min(Math.max(pos.x, joystickPos.x - size), joystickPos.x + size),
  //                          top-clamping           bottom-clamping
  y: Math.min(Math.max(pos.y, joystickPos.y - size), joystickPos.y + size)
});
var isNumber = (value) => {
  return typeof value === "number" && !isNaN(value);
};

// nipplejs-master/packages/nipplejs/src/Super.ts
var LOG_LEVELS = {
  debug: 0,
  info: 1,
  warning: 2,
  error: 3,
  none: 4
};
var currentLogLevel = "warning";
var Super = class {
  uid = 0;
  index = 0;
  name = "super";
  _domHandlers_ = /* @__PURE__ */ new Map();
  _handlers_ = {};
  constructor(name) {
    this.name = name;
    this.log("construct", this.name, this.index);
  }
  mapOnEvents(arg, cb) {
    const types = arg.split(/[ ,]+/g);
    for (let i = 0; i < types.length; i += 1) {
      cb(types[i]);
    }
  }
  on(arg, cb) {
    this.mapOnEvents(arg, (type) => {
      this._handlers_[type] = this._handlers_[type] || /* @__PURE__ */ new Set();
      this._handlers_[type].add(cb);
    });
  }
  off(arg, cb) {
    if (arg === void 0) {
      this._handlers_ = {};
    } else {
      this.mapOnEvents(arg, (type) => {
        if (cb === void 0) {
          this._handlers_[type] = /* @__PURE__ */ new Set();
        } else if (this._handlers_[type]) {
          this._handlers_[type].delete(cb);
        }
      });
    }
  }
  trigger(arg, data) {
    this.mapOnEvents(arg, (type) => {
      this.log(`- "${type}" [trigger]`);
      const handlers = this._handlers_[type];
      if (handlers && handlers.size) {
        const snapshot = [...handlers];
        for (const handler of snapshot) {
          handler.call(this, {
            type,
            target: this,
            data
          });
        }
      }
    });
  }
  // Bind DOM events.
  bindEvt(el, type, handler) {
    const cb = (evt) => {
      for (const domEvt of processEvents(evt)) {
        this.log(`- "${type}" [dom:trigger:${domEvt.identifier}]`);
        handler.call(this, domEvt);
      }
    };
    this._domHandlers_.set(handler, cb);
    bindEvt(el, PRIMARY_BIND[type], cb);
    if (SECONDARY_BIND?.[type]) {
      bindEvt(el, SECONDARY_BIND[type], cb);
    }
  }
  // Unbind DOM events.
  unbindEvt(el, type, handler) {
    const cb = this._domHandlers_.get(handler);
    if (!cb) {
      this.error(`Internal handler not found for event ${type}.`, handler);
      return;
    }
    unbindEvt(el, PRIMARY_BIND[type], cb);
    if (SECONDARY_BIND?.[type]) {
      unbindEvt(el, SECONDARY_BIND[type], cb);
    }
    this._domHandlers_.delete(handler);
  }
  logPrefix() {
    const prefixes = {
      super: "",
      joystick: "  ",
      collection: "    ",
      factory: "      "
    };
    return prefixes[this.name];
  }
  logSuffix() {
    return `[${this.name}|${this.uid}]`;
  }
  static get logLevel() {
    return currentLogLevel;
  }
  static set logLevel(level) {
    currentLogLevel = level;
  }
  log(...args) {
    if (LOG_LEVELS[currentLogLevel] <= LOG_LEVELS.debug) {
      console.log(this.logPrefix(), ...args, this.logSuffix());
    }
  }
  info(...args) {
    if (LOG_LEVELS[currentLogLevel] <= LOG_LEVELS.info) {
      console.info(this.logPrefix(), ...args, this.logSuffix());
    }
  }
  warn(...args) {
    if (LOG_LEVELS[currentLogLevel] <= LOG_LEVELS.warning) {
      console.warn(this.logPrefix(), ...args, this.logSuffix());
    }
  }
  error(...args) {
    if (LOG_LEVELS[currentLogLevel] <= LOG_LEVELS.error) {
      console.error(this.logPrefix(), ...args, this.logSuffix());
    }
  }
};
var Super_default = Super;

// nipplejs-master/packages/nipplejs/src/Joystick.ts
var Joystick = class _Joystick extends Super_default {
  static index = 0;
  _identifier;
  _pressure;
  uid;
  position;
  frontPosition;
  collection;
  ui;
  pressureInterval;
  removeTimeout;
  showTimeout;
  activeTimeout;
  restTimeout;
  direction = {};
  options;
  defaults = {
    size: 100,
    threshold: 0.1,
    color: "white",
    fadeTime: 250,
    dataOnly: false,
    restJoystick: true,
    restOpacity: 0.5,
    mode: "dynamic",
    zone: document.body,
    lockX: false,
    lockY: false,
    shape: "circle"
  };
  constructor(collection, options) {
    super("joystick");
    this.position = options.position;
    this.frontPosition = options.frontPosition;
    this.collection = collection;
    this.options = { ...this.defaults, ...options };
    if (this.options.mode === "dynamic") {
      this.options.restOpacity = 0;
    }
    this.uid = _Joystick.index++;
    this.ui = {
      el: document.createElement("div"),
      back: document.createElement("div"),
      front: document.createElement("div")
    };
  }
  init() {
    if (!this.options.dataOnly) {
      this.buildEl();
    }
    this.trigger("added", this);
    this.trigger("joystickCreated", this);
  }
  get identifier() {
    return this._identifier;
  }
  set identifier(identifier) {
    if (!isNumber(identifier)) {
      this.trigger(`detached`, {
        collection: this.collection,
        joystick: this,
        identifier: this._identifier
      });
      this._identifier = void 0;
    } else {
      this._identifier = identifier;
      this.trigger(`attached`, {
        collection: this.collection,
        joystick: this,
        identifier
      });
    }
  }
  resolveColors() {
    const color = this.options.color;
    if (typeof color === "object" && color !== null) {
      return color;
    }
    return { front: color, back: color };
  }
  buildEl() {
    this.ui.el.className = `joystick collection_${this.collection.uid}`;
    this.ui.back.className = "back";
    this.ui.front.className = "front";
    this.ui.el.setAttribute("id", `joystick_${this.collection.uid}_${this.uid}`);
    this.ui.el.appendChild(this.ui.back);
    this.ui.el.appendChild(this.ui.front);
    const animTime = `${this.options.fadeTime}ms`;
    const borderStyle = configStylePropertyObject("borderRadius", "50%");
    const transitStyle = configStylePropertyObject("transition", `opacity ${animTime}`);
    const colors = this.resolveColors();
    extend(this.ui.el.style, {
      position: "absolute",
      opacity: this.options.restOpacity.toString(),
      display: "block",
      zIndex: "999",
      touchAction: "none",
      userSelect: "none",
      ...transitStyle
    });
    extend(this.ui.back.style, {
      position: "absolute",
      display: "block",
      width: `${this.options.size}px`,
      height: `${this.options.size}px`,
      left: "0",
      marginLeft: `${-this.options.size / 2}px`,
      marginTop: `${-this.options.size / 2}px`,
      background: colors.back,
      ...this.options.shape === "circle" ? borderStyle : {}
    });
    extend(this.ui.front.style, {
      width: `${this.options.size / 2}px`,
      height: `${this.options.size / 2}px`,
      position: "absolute",
      display: "block",
      left: "0",
      marginLeft: `${-this.options.size / 4}px`,
      marginTop: `${-this.options.size / 4}px`,
      background: colors.front,
      opacity: ".5",
      transform: "translate(0px, 0px)",
      ...borderStyle
    });
  }
  get pressure() {
    return this._pressure ?? 0;
  }
  set pressure(pressure) {
    if (pressure !== this._pressure) {
      this._pressure = pressure;
      this.trigger("pressure", pressure);
    }
  }
  startPressureInterval(evt) {
    if (this.pressureInterval) {
      return;
    }
    this.pressureInterval = window.setInterval(() => {
      this.pressure = getPressureFromEvt(evt);
    }, 100);
  }
  stopPressureInterval() {
    clearInterval(this.pressureInterval);
    this.pressureInterval = void 0;
  }
  // Inject the Joystick instance into DOM.
  addToDom() {
    if (this.options.dataOnly || this.options.zone.contains(this.ui.el)) {
      return;
    }
    this.options.zone.appendChild(this.ui.el);
  }
  // Remove the Joystick instance from DOM.
  removeFromDom() {
    if (this.options.dataOnly || !this.options.zone.contains(this.ui.el)) {
      return;
    }
    this.options.zone.removeChild(this.ui.el);
  }
  clearTimeouts() {
    clearTimeout(this.removeTimeout);
    clearTimeout(this.showTimeout);
    clearTimeout(this.restTimeout);
    clearTimeout(this.activeTimeout);
    this.removeTimeout = void 0;
    this.showTimeout = void 0;
    this.restTimeout = void 0;
    this.activeTimeout = void 0;
  }
  // Fade in the Joystick instance.
  start(evt, cb) {
    this.trigger("start", this);
    this.clearTimeouts();
    if (this.options.dataOnly) {
      if (typeof cb === "function") {
        cb.call(this);
      }
      return;
    }
    this.addToDom();
    this.startPressureInterval(evt);
    requestAnimationFrame(() => {
      this.ui.el.style.opacity = "1";
    });
    this.showTimeout = window.setTimeout(() => {
      this.showTimeout = void 0;
      this.trigger("shown", this);
      if (typeof cb === "function") {
        cb.call(this);
      }
    }, this.options.fadeTime);
  }
  // Fade out the Joystick instance.
  end(cb) {
    this.resetDirection();
    this.clearTimeouts();
    this.stopPressureInterval();
    this.pressure = 0;
    this.trigger("end", this);
    if (this.options.dataOnly) {
      if (typeof cb === "function") {
        cb.call(this);
      }
      return;
    }
    this.ui.el.style.opacity = this.options.restOpacity.toString();
    if (this.options.restJoystick) {
      const rest = this.options.restJoystick;
      const newPosition = {
        x: rest === true || rest.x !== false ? 0 : this.frontPosition.x,
        y: rest === true || rest.y !== false ? 0 : this.frontPosition.y
      };
      this.setPosition(cb, newPosition);
    }
    clearTimeout(this.removeTimeout);
    this.removeTimeout = window.setTimeout(() => {
      this.removeTimeout = void 0;
      this.ui.el.style.display = this.options.mode === MODES.dynamic ? "none" : "block";
      this.trigger("hidden", this);
      if (this.options.mode === MODES.dynamic) {
        this.trigger("removed", this);
        this.destroy();
      }
      if (typeof cb === "function") {
        cb.call(this);
      }
    }, this.options.fadeTime);
  }
  setTransition(animated = false, cb) {
    if (animated) {
      const activeTime = 100;
      const animTime = `${activeTime}ms`;
      const transitStyle = extend(
        // Transition style.
        configStylePropertyObject("transition", `transform ${animTime}`),
        // Transform style.
        configStylePropertyObject(
          "transform",
          `translate(${this.frontPosition.x}px, ${this.frontPosition.y}px)`
        )
      );
      extend(this.ui.front.style, transitStyle);
      clearTimeout(this.activeTimeout);
      this.activeTimeout = window.setTimeout(() => {
        this.activeTimeout = void 0;
        if (typeof cb === "function") {
          cb.call(this);
        }
      }, activeTime);
    } else {
      extend(this.ui.front.style, configStylePropertyObject("transition", "none"));
    }
  }
  // Set the Joystick to the specified position
  setPosition(cb, position) {
    this.frontPosition = {
      x: position.x,
      y: position.y
    };
    this.setTransition(true);
    clearTimeout(this.restTimeout);
    this.restTimeout = window.setTimeout(() => {
      this.restTimeout = void 0;
      if (typeof cb === "function") {
        cb.call(this);
      }
      this.setTransition(false);
      this.trigger("rested", this);
    }, this.options.fadeTime);
  }
  resetDirection() {
    this.direction = {};
  }
  computeDirectionAndTriggerEvents(obj) {
    const rAngle = obj.angle.radian;
    const direction = {};
    if (rAngle > ANGLE_45 && rAngle < ANGLE_45 * 3 && !obj.lockX) {
      direction.angle = "up";
    } else if (rAngle > -ANGLE_45 && rAngle <= ANGLE_45 && !obj.lockY) {
      direction.angle = "left";
    } else if (rAngle > -ANGLE_45 * 3 && rAngle <= -ANGLE_45 && !obj.lockX) {
      direction.angle = "down";
    } else if (!obj.lockY) {
      direction.angle = "right";
    }
    if (!obj.lockY) {
      if (rAngle > -ANGLE_90 && rAngle < ANGLE_90) {
        direction.x = "left";
      } else {
        direction.x = "right";
      }
    }
    if (!obj.lockX) {
      if (rAngle > 0) {
        direction.y = "up";
      } else {
        direction.y = "down";
      }
    }
    obj.angle = {
      radian: radians(180 - obj.angle.degree),
      degree: 180 - obj.angle.degree
    };
    this.triggerDirectionEvents(obj, direction);
    return obj;
  }
  triggerDirectionEvents(obj, direction) {
    if (obj.force > this.options.threshold) {
      const oldDirection = {
        x: this.direction.x,
        y: this.direction.y,
        angle: this.direction.angle
      };
      this.direction = direction;
      obj.direction = direction;
      if (oldDirection.x !== direction.x) {
        this.trigger(`plain plain:${direction.x}`, obj);
      }
      if (oldDirection.y !== direction.y) {
        this.trigger(`plain plain:${direction.y}`, obj);
      }
      if (oldDirection.angle !== direction.angle) {
        this.trigger(`dir dir:${direction.angle}`, obj);
      }
    } else {
      this.resetDirection();
    }
    this.trigger("move", obj);
  }
  // Entirely destroy this Joystick
  destroy() {
    this.clearTimeouts();
    this.identifier = void 0;
    this.removeFromDom();
    this.trigger("joystickDestroyed", this);
    this.off();
  }
};
var Joystick_default = Joystick;

// nipplejs-master/packages/nipplejs/src/Collection.ts
var Collection = class _Collection extends Super_default {
  /**
   *  The static incremented ID of the Collections.
   * */
  static index = 0;
  /**
   *  The unique ID of this Collection instance.
   * */
  uid;
  /**
   *  The parent factory that created this Collection.
   * */
  factory;
  /**
   *  The options of this Collection.
   * */
  options;
  /**
   *  The list of all the Joysticks of this Collection.
   *
   *  Indexed by their uid.
   * */
  all = /* @__PURE__ */ new Map();
  /**
   *  The list of the idle Joysticks of this Collection.
   *
   *  Idle Joysticks are the ones that are not being moved by the user.
   *
   *  Indexed by their uid.
   * */
  idles = /* @__PURE__ */ new Set();
  /**
   *  The list of the active Joysticks of this Collection.
   *
   *  Active Joysticks are the ones that are being moved or touched by the user.
   *
   *  Indexed by their event's identifier.
   * */
  actives = /* @__PURE__ */ new Map();
  /**
   *  The list of the resting Joysticks of this Collection.
   *
   *  Resting Joysticks are the ones that are on their way out.
   *
   *  Keeping them here, just in case we get a new start before the end.
   *
   *  Indexed by their event's identifier.
   * */
  resting = /* @__PURE__ */ new Map();
  /**
   *  Is the parent element of the Joysticks a flex container?
   * */
  parentIsFlex = false;
  /**
   *  The bounding box of the parent element of the Joysticks.
   * */
  box;
  /**
   *  ResizeObserver watching the zone element for automatic repositioning.
   * */
  resizeObserver;
  /**
   *  The default options of a Collection.
   * */
  defaults = {
    catchDistance: 200,
    color: "white",
    dataOnly: false,
    dynamicPage: false,
    fadeTime: 250,
    follow: false,
    lockX: false,
    lockY: false,
    maxNumberOfJoysticks: 10,
    mode: MODES.dynamic,
    multitouch: false,
    position: { top: "0px", left: "0px" },
    restJoystick: true,
    restOpacity: 0.5,
    shape: "circle",
    size: 100,
    threshold: 0.1,
    zone: document.body
  };
  constructor(factory2, options) {
    super("collection");
    this.factory = factory2;
    this.uid = _Collection.index++;
    this.options = { ...this.defaults, ...options };
    if (this.options.mode === MODES.static || this.options.mode === MODES.semi) {
      this.options.multitouch = false;
    }
    if (!this.options.multitouch) {
      this.options.maxNumberOfJoysticks = 1;
    }
    const computedStyle = this.options.zone.parentElement && getComputedStyle(this.options.zone.parentElement);
    if (computedStyle?.display === "flex") {
      this.parentIsFlex = true;
    }
    const zonePosition = getComputedStyle(this.options.zone).position;
    if (zonePosition === "static") {
      this.warn(
        'The zone element has no CSS "position" set (it is "static").',
        "Joysticks may not be positioned correctly.",
        'Set "position: relative" (or absolute/fixed) on the zone element.'
      );
    }
    this.box = this.options.zone.getBoundingClientRect();
    this.bindEvt(this.options.zone, "start", this.processOnStart);
    extend(this.options.zone.style, {
      touchAction: "none",
      userSelect: "none",
      webkitUserSelect: "none"
    });
    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.reposition();
      });
      this.resizeObserver.observe(this.options.zone);
    }
  }
  init() {
    this.trigger("collectionCreated", this);
    if (this.options.mode === MODES.static) {
      const joystick = this.createJoystick(this.options.position);
      joystick.addToDom();
    }
  }
  getJoystickByUid(uid) {
    if (uid === void 0) {
      return this.all.values().next().value;
    }
    return this.all.get(uid);
  }
  bindJoystick(joystick) {
    joystick.on("joystickDestroyed", () => {
      this.deleteJoystickFromLists(joystick);
    });
    joystick.on("attached", (evt) => {
      this.idles.delete(evt.data.joystick.uid);
      this.actives.set(evt.data.identifier, joystick);
    });
    joystick.on("detached", (evt) => {
      this.idles.add(evt.data.joystick.uid);
      this.deleteIdentifierFromLists(evt.data.identifier);
    });
    joystick.on("end", (evt) => {
      if (isNumber(evt.data.identifier)) {
        this.actives.delete(evt.data.identifier);
        this.resting.set(evt.data.identifier, joystick);
      }
      this.idles.add(evt.data.uid);
    });
    joystick.on("start", (evt) => {
      if (isNumber(evt.data.identifier)) {
        this.resting.delete(evt.data.identifier);
      }
    });
    joystick.on("hidden", (evt) => {
      if (isNumber(evt.data.identifier)) {
        this.resting.delete(evt.data.identifier);
      }
    });
    joystick.on("pressure", (evt) => {
      this.trigger(`pressure ${joystick.uid}:pressure`, evt.data);
    });
    joystick.on("attached detached", (evt) => {
      const type = `${evt.type} ${evt.data.joystick.uid}:${evt.type}`;
      this.trigger(type, evt.data);
    });
    joystick.on(
      "added start shown hidden rested removed end joystickCreated joystickDestroyed",
      (evt) => {
        const type = `${evt.type} ${evt.data.uid}:${evt.type}`;
        this.trigger(type, evt.data);
      }
    );
    joystick.on("move", (evt) => {
      this.trigger(`move ${evt.data.instance.uid}:move`, evt.data);
    });
    joystick.on("dir dir:up dir:right dir:down dir:left", (evt) => {
      const type = `${evt.type} ${evt.data.instance.uid}:${evt.type}`;
      this.trigger(type, evt.data);
    });
    joystick.on("plain plain:up plain:right plain:down plain:left", (evt) => {
      const type = `${evt.type} ${evt.data.instance.uid}:${evt.type}`;
      this.trigger(type, evt.data);
    });
  }
  deleteJoystickFromLists(joystick) {
    this.deleteUidFromLists(joystick.uid);
    if (isNumber(joystick.identifier)) {
      this.deleteIdentifierFromLists(joystick.identifier);
    }
  }
  deleteUidFromLists(uid) {
    this.all.delete(uid);
    this.idles.delete(uid);
  }
  deleteIdentifierFromLists(identifier) {
    this.actives.delete(identifier);
    this.resting.delete(identifier);
  }
  getOrCreate(position) {
    if (this.options.mode === MODES.semi || this.options.mode === MODES.static) {
      const idleUid = this.idles.values().next().value;
      if (isNumber(idleUid)) {
        const joystick = this.all.get(idleUid);
        if (!joystick) {
          this.error(`Couldn't find the joystick ${idleUid}. Creating a new one.`);
          this.deleteUidFromLists(idleUid);
        } else {
          return joystick;
        }
      }
      if (this.options.mode === MODES.semi) {
        return this.createJoystick(position);
      }
      this.warn("Couldn't find the expected joystick. Creating a new one.");
    }
    return this.createJoystick(position);
  }
  createJoystick(position) {
    const scroll = this.factory.scroll;
    const offset = {
      x: this.parentIsFlex ? scroll.x : scroll.x + this.box.left,
      y: this.parentIsFlex ? scroll.y : scroll.y + this.box.top
    };
    let toApply;
    let newPosition;
    if (isNumber(position.x) && isNumber(position.y)) {
      toApply = {
        x: position.x - offset.x,
        y: position.y - offset.y
      };
      newPosition = {
        x: position.x,
        y: position.y
      };
    } else if (position.top || position.right || position.bottom || position.left) {
      const stub = document.createElement("DIV");
      extend(stub.style, {
        visibility: "hidden",
        position: "absolute",
        top: position.top,
        right: position.right,
        bottom: position.bottom,
        left: position.left
      });
      this.options.zone.appendChild(stub);
      const stubBox = stub.getBoundingClientRect();
      this.options.zone.removeChild(stub);
      toApply = position;
      newPosition = {
        x: stubBox.left + scroll.x,
        y: stubBox.top + scroll.y
      };
    } else {
      this.error("Invalid or missing position.", position);
      return void 0;
    }
    const joystick = new Joystick_default(this, {
      color: this.options.color,
      size: this.options.size,
      threshold: this.options.threshold,
      fadeTime: this.options.fadeTime,
      dataOnly: this.options.dataOnly,
      restJoystick: this.options.restJoystick,
      restOpacity: this.options.restOpacity,
      mode: this.options.mode,
      // Page-absolute position of the joystick center.
      // Used to compute distance/angle in processOnMove and catchDistance in semi mode.
      position: newPosition,
      zone: this.options.zone,
      frontPosition: {
        x: 0,
        y: 0
      },
      shape: this.options.shape
    });
    if (this.all.has(joystick.uid)) {
      this.error(`Joystick with uid ${joystick.uid} already exists.`);
    }
    if (!this.options.dataOnly) {
      applyPosition(joystick.ui.el, toApply);
      applyPosition(joystick.ui.front, joystick.frontPosition);
    }
    this.all.set(joystick.uid, joystick);
    this.idles.add(joystick.uid);
    this.bindJoystick(joystick);
    joystick.init();
    return joystick;
  }
  processOnStart(evt, _depth = 0) {
    this.box = this.options.zone.getBoundingClientRect();
    if (
      // Only if the event is already active.
      !this.actives.has(evt.identifier) && this.actives.size >= this.options.maxNumberOfJoysticks
    ) {
      this.warn("No more joysticks allowed.");
      return;
    }
    const joystick = this.actives.get(evt.identifier) || this.resting.get(evt.identifier) || this.getOrCreate(evt.position);
    const process = () => {
      joystick.start(evt.raw);
      joystick.identifier = evt.identifier;
      this.processOnMove(evt, true);
    };
    if (this.options.mode === MODES.semi) {
      const distance2 = distance(evt.position, joystick.position);
      if (distance2 <= this.options.catchDistance) {
        process();
      } else if (_depth < 3) {
        joystick.destroy();
        this.processOnStart(evt, _depth + 1);
      } else {
        this.error("Max semi-mode recursion depth reached.");
      }
    } else {
      process();
    }
  }
  /**
   *  Whenever a move event happens.
   *
   *  This is called from the Factory.
   * */
  processOnMove(evt, animated = false) {
    const joystick = this.actives.get(evt.identifier);
    const scroll = this.factory.scroll;
    if (!joystick) {
      this.error(`Found zombie joystick onMove with identifier ${evt.identifier}`);
      this.deleteIdentifierFromLists(evt.identifier);
      return;
    }
    if (this.options.dynamicPage) {
      this.reposition();
    }
    const size = joystick.options.size / 2;
    let pos = {
      x: evt.position.x,
      y: evt.position.y
    };
    if (this.options.lockX) {
      pos.y = joystick.position.y;
    }
    if (this.options.lockY) {
      pos.x = joystick.position.x;
    }
    let dist = distance(pos, joystick.position);
    const angle2 = angle(pos, joystick.position);
    const rAngle = radians(angle2);
    const force = dist / size;
    const raw = {
      distance: dist,
      position: pos
    };
    let clamped_dist;
    let clamped_pos;
    if (joystick.options.shape === "circle") {
      clamped_dist = Math.min(dist, size);
      clamped_pos = findCoord(joystick.position, clamped_dist, angle2);
    } else {
      clamped_pos = clamp(pos, joystick.position, size);
      clamped_dist = distance(clamped_pos, joystick.position);
    }
    let baseDelta = { x: 0, y: 0 };
    if (this.options.follow) {
      if (dist > size) {
        const delta_x = pos.x - clamped_pos.x;
        const delta_y = pos.y - clamped_pos.y;
        baseDelta = { x: delta_x, y: -delta_y };
        joystick.position.x += delta_x;
        joystick.position.y += delta_y;
        extend(joystick.ui.el.style, {
          top: `${joystick.position.y - (this.box.top + scroll.y)}px`,
          left: `${joystick.position.x - (this.box.left + scroll.x)}px`
        });
        dist = distance(pos, joystick.position);
      }
    } else {
      pos = clamped_pos;
      dist = clamped_dist;
    }
    const xPosition = pos.x - joystick.position.x;
    const yPosition = pos.y - joystick.position.y;
    joystick.frontPosition = {
      x: xPosition,
      y: yPosition
    };
    if (!this.options.dataOnly) {
      if (animated) {
        joystick.setTransition(true, () => {
          joystick.setTransition(false);
        });
      }
      joystick.ui.front.style.transform = `translate(${xPosition}px,${yPosition}px)`;
    }
    const toSend = {
      position: pos,
      force,
      pressure: evt.pressure,
      distance: dist,
      angle: {
        radian: rAngle,
        degree: angle2
      },
      vector: {
        x: xPosition / size,
        y: -yPosition / size
      },
      raw,
      instance: joystick,
      lockX: this.options.lockX,
      lockY: this.options.lockY,
      baseDelta
    };
    joystick.computeDirectionAndTriggerEvents(toSend);
  }
  processOnEnd(evt) {
    const joystick = this.actives.get(evt.identifier);
    if (!joystick) {
      this.error(`Found zombie joystick onEnd with identifier ${evt.identifier}`);
      this.deleteIdentifierFromLists(evt.identifier);
      return;
    }
    joystick.end();
  }
  /**
   * Recalculate the zone bounding box and all joystick positions.
   * Call this after the zone element has been moved, resized, or
   * when its layout has changed (e.g. entering fullscreen).
   * This is a lighter alternative to `dynamicPage: true` which
   * recalculates on every move event.
   */
  reposition() {
    this.factory.scroll = getScroll();
    this.box = this.options.zone.getBoundingClientRect();
    const scroll = this.factory.scroll;
    this.all.forEach((joystick) => {
      if (joystick.options.dataOnly) {
        return;
      }
      const elBox = joystick.ui.el.getBoundingClientRect();
      joystick.position = {
        x: scroll.x + elBox.left,
        y: scroll.y + elBox.top
      };
    });
  }
  destroy() {
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
      this.resizeObserver = void 0;
    }
    this.unbindEvt(this.options.zone, "start", this.processOnStart);
    this.all.forEach((joystick) => {
      joystick.destroy();
    });
    this.all.clear();
    this.idles.clear();
    this.actives.clear();
    this.resting.clear();
    this.trigger("collectionDestroyed", this);
    this.off();
  }
};
var Collection_default = Collection;

// nipplejs-master/packages/nipplejs/src/Factory.ts
var Factory = class extends Super_default {
  /** Current window scroll position, kept in sync via a scroll listener. */
  scroll = getScroll();
  binded = false;
  joysticksByUid = /* @__PURE__ */ new Map();
  joysticksByIdentifier = /* @__PURE__ */ new Map();
  collections = /* @__PURE__ */ new Set();
  resizeHandler = null;
  scrollHandler = null;
  constructor() {
    super("factory");
    this.bindResize();
    this.bindScroll();
    this.trigger("factoryCreated", this);
  }
  // Stable references for throttle (avoids creating new closures per event)
  repositionAll = () => {
    this.collections.forEach((collection) => {
      collection.reposition();
    });
  };
  refreshScroll = () => {
    this.scroll = getScroll();
  };
  // Listen for resize, to reposition every joystick
  bindResize() {
    this.resizeHandler = () => throttle(this.repositionAll);
    bindEvt(window, "resize", this.resizeHandler);
  }
  // Listen for scrolls, so we have a global scroll value
  // without having to request it all the time.
  bindScroll() {
    this.scrollHandler = () => throttle(this.refreshScroll);
    bindEvt(window, "scroll", this.scrollHandler);
  }
  // Get a joystick from its uid.
  // Public API, not used internally.
  getJoystickByUid(uid) {
    return this.joysticksByUid.get(uid);
  }
  // Get a joystick from its identifier.
  // Public API, not used internally.
  getJoystickByIdentifier(identifier) {
    return this.joysticksByIdentifier.get(identifier);
  }
  // Collection Factory
  create(options) {
    const collection = new Collection_default(this, options);
    this.bindCollection(collection);
    this.collections.add(collection);
    collection.init();
    return collection;
  }
  removeJoystickFromLists(joystick) {
    this.joysticksByUid.delete(joystick.uid);
    if (isNumber(joystick.identifier)) {
      this.joysticksByIdentifier.delete(joystick.identifier);
    }
  }
  bindCollection(collection) {
    collection.on("collectionDestroyed", (evt) => {
      this.collections.delete(evt.data);
      evt.data.all.forEach((joystick) => {
        this.removeJoystickFromLists(joystick);
      });
      this.unbindDocument();
    });
    collection.on("joystickDestroyed", (evt) => {
      this.removeJoystickFromLists(evt.data);
      this.unbindDocument();
    });
    collection.on("end", (evt) => {
      if (isNumber(evt.data.identifier)) {
        this.joysticksByIdentifier.delete(evt.data.identifier);
      }
      this.unbindDocument();
    });
    collection.on("added", (evt) => {
      this.joysticksByUid.set(evt.data.uid, evt.data);
      this.bindDocument();
    });
    collection.on("attached", (evt) => {
      this.joysticksByIdentifier.set(evt.data.identifier, evt.data.joystick);
    });
    collection.on("pressure", (evt) => {
      this.trigger(`pressure ${evt.target.uid}:pressure`, evt.data);
    });
    collection.on("collectionCreated collectionDestroyed", (evt) => {
      const type = `${evt.type} ${evt.data.uid}:${evt.type}`;
      this.trigger(type, evt.data);
    });
    collection.on("attached detached", (evt) => {
      const type = `${evt.type} ${evt.data.joystick.uid}:${evt.type}`;
      this.trigger(type, evt.data);
    });
    collection.on(
      "added start shown hidden rested removed end joystickCreated joystickDestroyed",
      (evt) => {
        const type = `${evt.type} ${evt.data.uid}:${evt.type}`;
        this.trigger(type, evt.data);
      }
    );
    collection.on("move", (evt) => {
      this.trigger(`move ${evt.data.instance.uid}:move`, evt.data);
    });
    collection.on("dir dir:up dir:right dir:down dir:left", (evt) => {
      const type = `${evt.type} ${evt.data.instance.uid}:${evt.type}`;
      this.trigger(type, evt.data);
    });
    collection.on("plain plain:up plain:right plain:down plain:left", (evt) => {
      const type = `${evt.type} ${evt.data.instance.uid}:${evt.type}`;
      this.trigger(type, evt.data);
    });
  }
  cleanInactiveTouches(evt) {
    if (!("touches" in evt.initial)) {
      return;
    }
    const activeIdentifiers = Array.from(evt.initial.touches).map((t) => t.identifier);
    this.log(
      "Cleaning inactive",
      activeIdentifiers,
      Array.from(this.joysticksByIdentifier.keys())
    );
    const entries = Array.from(this.joysticksByIdentifier.entries());
    for (const [identifier, joystick] of entries) {
      if (joystick.collection.options.mode !== MODES.dynamic) {
        continue;
      }
      if (!activeIdentifiers.includes(identifier)) {
        if (!joystick) {
          this.error(`No collection found for cleaning identifier ${identifier}`);
          return;
        }
        this.log("\u{1F4A3} Cleaning", identifier);
        const raw = evt.raw;
        joystick.collection.processOnEnd(
          processEvent(evt.initial, {
            identifier,
            pageX: raw.pageX,
            pageY: raw.pageY,
            clientX: raw.clientX,
            clientY: raw.clientY
          })
        );
      }
    }
  }
  bindDocument() {
    if (!this.binded) {
      this.log("bind dom");
      this.bindEvt(document, "start", this.onstart);
      this.bindEvt(document, "move", this.onmove);
      this.bindEvt(document, "end", this.onend);
      this.bindEvt(document, "pressure", this.onpressure);
      this.binded = true;
    }
  }
  unbindDocument(force = false) {
    if (this.binded && (!this.joysticksByUid.size || force === true)) {
      this.log(`${force ? "force " : ""}unbind dom`);
      this.unbindEvt(document, "start", this.onstart);
      this.unbindEvt(document, "move", this.onmove);
      this.unbindEvt(document, "end", this.onend);
      this.unbindEvt(document, "pressure", this.onpressure);
      this.binded = false;
    }
  }
  onstart(evt) {
    this.cleanInactiveTouches(evt);
  }
  onmove(evt) {
    this.handleEventInCollection(evt, (coll) => {
      coll.processOnMove(evt);
    });
  }
  onend(evt) {
    this.cleanInactiveTouches(evt);
    this.handleEventInCollection(evt, (coll) => {
      coll.processOnEnd(evt);
    });
  }
  onpressure(evt) {
    evt.initial.preventDefault();
    const joystick = this.joysticksByIdentifier.get(evt.identifier);
    if (!joystick) {
      this.error(`No joystick found for pressure event ${evt.identifier}`);
      return;
    }
    joystick.pressure = evt.pressure;
  }
  handleEventInCollection(evt, cb) {
    const joystick = this.joysticksByIdentifier.get(evt.identifier);
    if (!joystick) {
      return;
    }
    cb(joystick.collection);
  }
  // Cleanly destroy the factory
  destroy() {
    this.unbindDocument(true);
    this.collections.forEach((collection) => {
      collection.destroy();
    });
    if (this.resizeHandler) {
      unbindEvt(window, "resize", this.resizeHandler);
      this.resizeHandler = null;
    }
    if (this.scrollHandler) {
      unbindEvt(window, "scroll", this.scrollHandler);
      this.scrollHandler = null;
    }
    this.trigger("factoryDestroyed", this);
    this.off();
  }
};
var Factory_default = Factory;

// nipplejs-master/packages/nipplejs/src/index.ts
var factory = new Factory_default();
var create = (options) => {
  return factory.create(options);
};
var setLogLevel = (level) => {
  Super_default.logLevel = level;
};
var getLogLevel = () => {
  return Super_default.logLevel;
};
var src_default = {
  create,
  factory,
  setLogLevel,
  getLogLevel
};

// nj-entry.ts
var nj_entry_default = src_default;
export {
  nj_entry_default as default
};
