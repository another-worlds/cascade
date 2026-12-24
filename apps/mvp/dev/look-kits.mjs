// The files of the samples (models/make_look.py) for dev/look-bench.mjs.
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
  raft: {files: [raftParts, raftLight, raftHead], extra: raftExtra},
  barge: {files: [bargeParts, bargeLight, bargeHead], extra: bargeExtra},
  gate: {files: [gateParts, gateLight, gateHead], extra: gateExtra},
  fin: {files: [finParts, finLight, finHead], extra: finExtra},
  quay: {files: [quayParts, quayLight, quayHead], extra: quayExtra},
  steps: {files: [stepsParts, stepsLight, stepsHead], extra: stepsExtra},
};
