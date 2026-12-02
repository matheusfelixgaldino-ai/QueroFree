import { Collection, KEYS } from './storage';
import type {
  AppNotification, Application, Contract, PaymentCard, ContractorProfile, FreelancerProfile, Job, Message,
  Negotiation, PasswordResetToken, Proposal, Report, Review, Session, User,
} from '../types';

export const db = {
  users: new Collection<User>(KEYS.users, 'usr'),
  sessions: new Collection<Session>(KEYS.sessions, 'ses'),
  freelancerProfiles: new Collection<FreelancerProfile>(KEYS.freelancerProfiles, 'frp'),
  contractorProfiles: new Collection<ContractorProfile>(KEYS.contractorProfiles, 'ctp'),
  jobs: new Collection<Job>(KEYS.jobs, 'job'),
  applications: new Collection<Application>(KEYS.applications, 'app'),
  negotiations: new Collection<Negotiation>(KEYS.negotiations, 'neg'),
  messages: new Collection<Message>(KEYS.messages, 'msg'),
  proposals: new Collection<Proposal>(KEYS.proposals, 'prp'),
  contracts: new Collection<Contract>(KEYS.contracts, 'ctr'),
  cards: new Collection<PaymentCard>(KEYS.cards, 'crd'),
  reviews: new Collection<Review>(KEYS.reviews, 'rev'),
  reports: new Collection<Report>(KEYS.reports, 'rep'),
  notifications: new Collection<AppNotification>(KEYS.notifications, 'ntf'),
  resetTokens: new Collection<PasswordResetToken>(KEYS.resetTokens, 'rst'),
};
