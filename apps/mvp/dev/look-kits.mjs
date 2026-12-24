// The files of the samples (models/make_look.py) for dev/look-bench.mjs.
import carParts from '../models/look-car_parts.bin';
import carLight from '../models/look-car_light.webp';
import carHead from '../models/look-car_parts.json';
import carExtra from '../models/look_car.json';
import monoParts from '../models/look-mono_parts.bin';
import monoLight from '../models/look-mono_light.webp';
import monoHead from '../models/look-mono_parts.json';
import monoExtra from '../models/look_mono.json';
import fanParts from '../models/look-fan_parts.bin';
import fanLight from '../models/look-fan_light.webp';
import fanHead from '../models/look-fan_parts.json';
import fanExtra from '../models/look_fan.json';
import isleParts from '../models/look-isle_parts.bin';
import isleLight from '../models/look-isle_light.webp';
import isleHead from '../models/look-isle_parts.json';
import isleExtra from '../models/look_isle.json';
import worksParts from '../models/look-works_parts.bin';
import worksLight from '../models/look-works_light.webp';
import worksHead from '../models/look-works_parts.json';
import worksExtra from '../models/look_works.json';
import liftParts from '../models/look-lift_parts.bin';
import liftLight from '../models/look-lift_light.webp';
import liftHead from '../models/look-lift_parts.json';
import liftExtra from '../models/look_lift.json';
import ferryParts from '../models/look-ferry_parts.bin';
import ferryLight from '../models/look-ferry_light.webp';
import ferryHead from '../models/look-ferry_parts.json';
import ferryExtra from '../models/look_ferry.json';
import padParts from '../models/look-pad_parts.bin';
import padLight from '../models/look-pad_light.webp';
import padHead from '../models/look-pad_parts.json';
import padExtra from '../models/look_pad.json';
import roomsParts from '../models/look-rooms_parts.bin';
import roomsLight from '../models/look-rooms_light.webp';
import roomsHead from '../models/look-rooms_parts.json';
import roomsExtra from '../models/look_rooms.json';
import legParts from '../models/look-leg_parts.bin';
import legLight from '../models/look-leg_light.webp';
import legHead from '../models/look-leg_parts.json';
import legExtra from '../models/look_leg.json';
import berthParts from '../models/look-berth_parts.bin';
import berthLight from '../models/look-berth_light.webp';
import berthHead from '../models/look-berth_parts.json';
import berthExtra from '../models/look_berth.json';
import trainParts from '../models/look-train_parts.bin';
import trainLight from '../models/look-train_light.webp';
import trainHead from '../models/look-train_parts.json';
import trainExtra from '../models/look_train.json';
import spineParts from '../models/look-spine_parts.bin';
import spineLight from '../models/look-spine_light.webp';
import spineHead from '../models/look-spine_parts.json';
import spineExtra from '../models/look_spine.json';
import portParts from '../models/look-port_parts.bin';
import portLight from '../models/look-port_light.webp';
import portHead from '../models/look-port_parts.json';
import portExtra from '../models/look_port.json';
import raftParts from '../models/look-raft_parts.bin';
import raftLight from '../models/look-raft_light.webp';
import raftHead from '../models/look-raft_parts.json';
import raftExtra from '../models/look_raft.json';
import bargeParts from '../models/look-barge_parts.bin';
import bargeLight from '../models/look-barge_light.webp';
import bargeHead from '../models/look-barge_parts.json';
import bargeExtra from '../models/look_barge.json';
import gateParts from '../models/look-gate_parts.bin';
import gateLight from '../models/look-gate_light.webp';
import gateHead from '../models/look-gate_parts.json';
import gateExtra from '../models/look_gate.json';
import finParts from '../models/look-fin_parts.bin';
import finLight from '../models/look-fin_light.webp';
import finHead from '../models/look-fin_parts.json';
import finExtra from '../models/look_fin.json';
import quayParts from '../models/look-quay_parts.bin';
import quayLight from '../models/look-quay_light.webp';
import quayHead from '../models/look-quay_parts.json';
import quayExtra from '../models/look_quay.json';
import stepsParts from '../models/look-steps_parts.bin';
import stepsLight from '../models/look-steps_light.webp';
import stepsHead from '../models/look-steps_parts.json';
import stepsExtra from '../models/look_steps.json';

export const LOOK = {
  car: {files: [carParts, carLight, carHead], extra: carExtra},
  mono: {files: [monoParts, monoLight, monoHead], extra: monoExtra},
  fan: {files: [fanParts, fanLight, fanHead], extra: fanExtra},
  isle: {files: [isleParts, isleLight, isleHead], extra: isleExtra},
  works: {files: [worksParts, worksLight, worksHead], extra: worksExtra},
  lift: {files: [liftParts, liftLight, liftHead], extra: liftExtra},
  ferry: {files: [ferryParts, ferryLight, ferryHead], extra: ferryExtra},
  pad: {files: [padParts, padLight, padHead], extra: padExtra},
  rooms: {files: [roomsParts, roomsLight, roomsHead], extra: roomsExtra},
  leg: {files: [legParts, legLight, legHead], extra: legExtra},
  berth: {files: [berthParts, berthLight, berthHead], extra: berthExtra},
  train: {files: [trainParts, trainLight, trainHead], extra: trainExtra},
  spine: {files: [spineParts, spineLight, spineHead], extra: spineExtra},
  port: {files: [portParts, portLight, portHead], extra: portExtra},
  raft: {files: [raftParts, raftLight, raftHead], extra: raftExtra},
  barge: {files: [bargeParts, bargeLight, bargeHead], extra: bargeExtra},
  gate: {files: [gateParts, gateLight, gateHead], extra: gateExtra},
  fin: {files: [finParts, finLight, finHead], extra: finExtra},
  quay: {files: [quayParts, quayLight, quayHead], extra: quayExtra},
  steps: {files: [stepsParts, stepsLight, stepsHead], extra: stepsExtra},
};
